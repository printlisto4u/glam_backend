const rateLimit = require('express-rate-limit');
const ApiError = require('../utils/ApiError');

const make = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(ApiError.tooMany(message)),
  });

module.exports = {
  globalLimiter: make(15 * 60 * 1000, 600, 'Too many requests, please slow down'),
  authLimiter: make(15 * 60 * 1000, 30, 'Too many authentication attempts, try again later'),
  forgotLimiter: make(60 * 60 * 1000, 5, 'Too many reset requests, try again in an hour'),
  publicWriteLimiter: make(10 * 60 * 1000, 8, 'Too many submissions, please try again later'),
};
