const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/token');
const { hasPermission } = require('../constants/permissions');
const User = require('../models/User');

/** Verifies the bearer access token and loads a fresh user (role is never trusted from the client). */
const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw ApiError.unauthorized();

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw ApiError.unauthorized(err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Account not found');
  if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated');

  req.user = user;
  next();
});

/** Role gate: authorize('admin') */
const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };

/** Permission gate: can('attendance:read:all') */
const can =
  (...permissions) =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    const allowed = permissions.some((p) => hasPermission(req.user.role, p));
    if (!allowed) return next(ApiError.forbidden());
    next();
  };

module.exports = { protect, authorize, can };
