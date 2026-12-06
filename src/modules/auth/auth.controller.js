const bcrypt = require('bcryptjs');
const User = require('../../models/User');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/response');
const { logAudit } = require('../../utils/audit');
const { sendMail, layout, esc } = require('../../utils/mailer');
const env = require('../../config/env');
const {
  sha256,
  randomToken,
  signAccessToken,
  newRefreshToken,
  REFRESH_COOKIE,
  refreshCookieOptions,
} = require('../../utils/token');

const MAX_SESSIONS = 5;
// Real hash generated at load so unknown-user logins cost the same as real ones (timing safety)
const DUMMY_HASH = bcrypt.hashSync('timing-safety-dummy', 12);

/** Accept email or an Indian phone number (spaces, +91, leading 0 tolerated). */
function buildIdentifierQuery(identifier) {
  const raw = identifier.trim();
  if (raw.includes('@')) return { email: raw.toLowerCase() };
  const digits = raw.replace(/\D/g, '');
  const phone = digits.length > 10 ? digits.slice(-10) : digits;
  return { phone };
}

function pruneTokens(user) {
  const now = new Date();
  user.refreshTokens = (user.refreshTokens || []).filter((t) => t.expiresAt > now);
  if (user.refreshTokens.length >= MAX_SESSIONS) {
    user.refreshTokens = user.refreshTokens.slice(-(MAX_SESSIONS - 1));
  }
}

/** Issues a new refresh token (cookie format "<userId>.<token>") and stores only its hash. */
function issueRefresh(req, res, user) {
  pruneTokens(user);
  const { token, hash, expiresAt } = newRefreshToken();
  user.refreshTokens.push({
    tokenHash: hash,
    expiresAt,
    userAgent: (req.headers['user-agent'] || '').slice(0, 200),
    ip: req.ip,
  });
  res.cookie(REFRESH_COOKIE, `${user._id}.${token}`, refreshCookieOptions());
}

function clearRefreshCookie(res) {
  const { maxAge: _maxAge, ...opts } = refreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE, opts);
}

const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  const user = await User.findOne(buildIdentifierQuery(identifier)).select('+passwordHash +refreshTokens');
  const GENERIC = 'Invalid credentials';

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw ApiError.unauthorized(GENERIC);
  }

  if (user.isLocked) {
    const mins = Math.ceil((user.lockUntil - new Date()) / 60000);
    throw ApiError.tooMany(`Account locked due to repeated failed attempts. Try again in ${mins} minute(s).`);
  }

  const valid = await user.comparePassword(password);
  if (!valid) {
    await user.registerFailedLogin();
    await logAudit(req, { actor: user, action: 'auth.login_failed', entity: 'User', entityId: user._id });
    if (user.isLocked) {
      throw ApiError.tooMany(`Too many failed attempts. Account locked for ${User.LOCK_MINUTES} minutes.`);
    }
    const left = User.MAX_FAILED_ATTEMPTS - user.failedLoginAttempts;
    throw ApiError.unauthorized(`${GENERIC}. ${left} attempt(s) remaining.`);
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Please contact the administrator.');
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();
  issueRefresh(req, res, user);
  await user.save();
  await logAudit(req, { actor: user, action: 'auth.login', entity: 'User', entityId: user._id });

  return ok(res, { accessToken: signAccessToken(user), user: user.toSafe() }, 'Login successful');
});

const refresh = asyncHandler(async (req, res) => {
  const cookie = req.cookies?.[REFRESH_COOKIE];
  if (!cookie || !cookie.includes('.')) throw ApiError.unauthorized('Session expired');

  const [userId, token] = cookie.split('.');
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) {
    clearRefreshCookie(res);
    throw ApiError.unauthorized('Session expired');
  }

  const hash = sha256(token || '');
  const idx = (user.refreshTokens || []).findIndex((t) => t.tokenHash === hash && t.expiresAt > new Date());

  if (idx === -1) {
    // Valid user but unknown/expired token: possible reuse of a rotated token -> revoke every session
    user.refreshTokens = [];
    await user.save();
    await logAudit(req, { actor: user, action: 'auth.refresh_reuse_detected', entity: 'User', entityId: user._id });
    clearRefreshCookie(res);
    throw ApiError.unauthorized('Session expired, please sign in again');
  }

  if (!user.isActive) {
    user.refreshTokens = [];
    await user.save();
    clearRefreshCookie(res);
    throw ApiError.forbidden('Your account has been deactivated');
  }

  // Rotate
  user.refreshTokens.splice(idx, 1);
  issueRefresh(req, res, user);
  await user.save();

  return ok(res, { accessToken: signAccessToken(user), user: user.toSafe() }, 'Token refreshed');
});

const logout = asyncHandler(async (req, res) => {
  const cookie = req.cookies?.[REFRESH_COOKIE];
  if (cookie && cookie.includes('.')) {
    const [userId, token] = cookie.split('.');
    const hash = sha256(token || '');
    await User.updateOne({ _id: userId }, { $pull: { refreshTokens: { tokenHash: hash } } });
  }
  clearRefreshCookie(res);
  return ok(res, null, 'Logged out');
});

const me = asyncHandler(async (req, res) => ok(res, { user: req.user.toSafe() }));

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash +refreshTokens');

  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect', [
      { field: 'currentPassword', message: 'Current password is incorrect' },
    ]);
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.mustChangePassword = false;
  user.refreshTokens = []; // sign out every other device
  issueRefresh(req, res, user);
  await user.save();
  await logAudit(req, { action: 'auth.change_password', entity: 'User', entityId: user._id });

  return ok(res, { accessToken: signAccessToken(user) }, 'Password changed successfully');
});

const forgotPassword = asyncHandler(async (req, res) => {
  const generic = 'If an account exists for that email/phone, a reset link has been sent.';
  const user = await User.findOne(buildIdentifierQuery(req.body.identifier));

  if (user && user.isActive) {
    const raw = randomToken(32);
    user.passwordResetTokenHash = sha256(raw);
    user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const base = user.role === 'employee' ? `${env.FRONTEND_URL}/employee` : env.ADMIN_URL;
    const link = `${base}/reset-password?token=${user._id}.${raw}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your Glam Sugga password',
      html: layout(
        'Password reset',
        `<p>Hello ${esc(user.name)},</p><p>Use the button below to choose a new password. This link expires in 30 minutes.</p>
         <p><a href="${esc(link)}" style="background:#B8934A;color:#1F1A14;padding:12px 22px;text-decoration:none;display:inline-block">Reset password</a></p>
         <p style="color:#6B6256;font-size:12px">If you did not request this, you can ignore this email.</p>`
      ),
      text: `Reset your password (valid 30 minutes): ${link}`,
    });
    await logAudit(req, { actor: user, action: 'auth.forgot_password', entity: 'User', entityId: user._id });
  }

  return ok(res, null, generic);
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const [userId, raw] = token.split('.');
  const user = userId && raw
    ? await User.findById(userId).select('+passwordResetTokenHash +passwordResetExpires +refreshTokens')
    : null;

  if (
    !user ||
    !user.passwordResetTokenHash ||
    user.passwordResetTokenHash !== sha256(raw) ||
    !user.passwordResetExpires ||
    user.passwordResetExpires < new Date()
  ) {
    throw ApiError.badRequest('This reset link is invalid or has expired');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.mustChangePassword = false;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.refreshTokens = [];
  await user.save();
  await logAudit(req, { actor: user, action: 'auth.reset_password', entity: 'User', entityId: user._id });

  return ok(res, null, 'Password reset successful. You can now sign in.');
});

module.exports = { login, refresh, logout, me, changePassword, forgotPassword, resetPassword };
