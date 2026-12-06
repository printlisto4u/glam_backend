const router = require('express').Router();
const ctrl = require('./auth.controller');
const v = require('./auth.validation');
const validate = require('../../middleware/validate');
const { protect } = require('../../middleware/auth');
const { verifyOrigin } = require('../../middleware/csrf');
const { authLimiter, forgotLimiter } = require('../../middleware/rateLimiters');

router.post('/login', authLimiter, validate(v.login), ctrl.login);
router.post('/refresh', authLimiter, verifyOrigin, ctrl.refresh);
router.post('/logout', verifyOrigin, ctrl.logout);
router.get('/me', protect, ctrl.me);
router.post('/change-password', protect, validate(v.changePassword), ctrl.changePassword);
router.post('/forgot-password', forgotLimiter, validate(v.forgotPassword), ctrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(v.resetPassword), ctrl.resetPassword);

module.exports = router;
