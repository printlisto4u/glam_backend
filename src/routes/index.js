const router = require('express').Router();
const mongoose = require('mongoose');
const { ok } = require('../utils/response');

router.get('/health', (_req, res) =>
  ok(res, {
    status: 'up',
    uptime: Math.round(process.uptime()),
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  })
);

router.use('/auth', require('../modules/auth/auth.routes'));

const catalog = require('../modules/catalog/catalog.routes');
const parties = require('../modules/parties/party.routes');
const documents = require('../modules/documents/documents.routes');
router.use('/products', catalog.products);
router.use('/categories', catalog.categories);
router.use('/customers', parties.customers);
router.use('/suppliers', parties.suppliers);
router.use('/quotations', documents.quotations);
router.use('/purchase-orders', documents.purchaseOrders);
router.use('/bills', documents.bills);
router.use('/settings', require('../modules/settings/settings.routes'));
router.use('/uploads', require('../modules/uploads/uploads.routes'));

// Upcoming modules (mounted as they are built):
// Upcoming: /employees /attendance /leave /dashboard /cms /public /enquiries /audit-logs

module.exports = router;
