const ApiError = require('../utils/ApiError');
const env = require('../config/env');

/**
 * CSRF defence for cookie-authenticated endpoints (refresh/logout):
 * cookies are SameSite + httpOnly, and we additionally require the Origin
 * header (when present) to be in the CORS whitelist.
 */
const verifyOrigin = (req, _res, next) => {
  const origin = req.headers.origin;
  if (origin && !env.clientUrls.includes(origin)) {
    return next(ApiError.forbidden('Origin not allowed'));
  }
  next();
};

module.exports = { verifyOrigin };
