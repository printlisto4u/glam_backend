const express = require('express');
const { makeController } = require('./documents.controller');
const v = require('./documents.validation');
const validate = require('../../middleware/validate');
const { protect, can } = require('../../middleware/auth');

function build(typeKey) {
  const c = makeController(typeKey);
  const r = express.Router();
  r.use(protect, can('documents:manage'));

  if (typeKey === 'quotation') {
    r.get('/template/default', c.getTemplate);
    r.put('/template/default', can('settings:manage'), validate(v.templateBody), c.saveTemplate);
    r.delete('/template/default', can('settings:manage'), c.resetTemplate);
  }

  r.get('/', validate(v.listQuery, 'query'), c.list);
  r.post('/', validate(v.documentBody), c.create);
  r.get('/:id', validate(v.idParam, 'params'), c.getOne);
  r.put('/:id', validate(v.idParam, 'params'), validate(v.documentBody), c.update);
  r.delete('/:id', validate(v.idParam, 'params'), c.remove);

  r.patch('/:id/status', validate(v.idParam, 'params'), validate(v.statusBody), c.setStatus);
  r.post('/:id/duplicate', validate(v.idParam, 'params'), c.duplicate);
  r.get('/:id/pdf', validate(v.idParam, 'params'), validate(v.pdfQuery, 'query'), c.pdfDownload);
  r.get('/:id/whatsapp', validate(v.idParam, 'params'), c.whatsapp);
  r.post('/:id/share', validate(v.idParam, 'params'), validate(v.shareBody), c.share);

  if (typeKey === 'quotation') {
    r.post('/:id/convert-to-bill', validate(v.idParam, 'params'), c.convertToBill);
  }
  if (typeKey === 'bill') {
    r.post('/:id/payments', validate(v.idParam, 'params'), validate(v.paymentBody), c.addPayment);
    r.delete('/:id/payments/:paymentId', validate(v.payParam, 'params'), c.voidPayment);
  }
  return r;
}

module.exports = {
  quotations: build('quotation'),
  purchaseOrders: build('purchase-order'),
  bills: build('bill'),
};
