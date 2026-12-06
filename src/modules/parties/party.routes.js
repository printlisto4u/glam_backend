const express = require('express');
const c = require('./party.controller');
const validate = require('../../middleware/validate');
const { protect, can } = require('../../middleware/auth');

function build(ctrl) {
  const r = express.Router();
  r.use(protect, can('customers:manage'));
  r.get('/', validate(c.schemas.listQuery, 'query'), ctrl.list);
  r.post('/', validate(c.schemas.partyBody), ctrl.create);
  r.get('/:id', validate(c.schemas.idParam, 'params'), ctrl.getOne);
  r.put('/:id', validate(c.schemas.idParam, 'params'), validate(c.schemas.partyBody.partial()), ctrl.update);
  r.delete('/:id', validate(c.schemas.idParam, 'params'), ctrl.remove);
  return r;
}

module.exports = { customers: build(c.customers), suppliers: build(c.suppliers) };
