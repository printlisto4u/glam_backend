const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const randomToken = (bytes = 48) => crypto.randomBytes(bytes).toString('hex');

function signAccessToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

/** Refresh tokens are opaque random strings; only their SHA-256 hash is stored. */
function newRefreshToken() {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86400 * 1000);
  return { token, hash: sha256(token), expiresAt };
}

const REFRESH_COOKIE = 'gs_refresh';

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/api/auth',
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 86400 * 1000,
  };
}

module.exports = {
  sha256,
  randomToken,
  signAccessToken,
  verifyAccessToken,
  newRefreshToken,
  REFRESH_COOKIE,
  refreshCookieOptions,
};
