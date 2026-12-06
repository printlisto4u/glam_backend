const router = require('express').Router();
const c = require('./catalog.controller');
const validate = require('../../middleware/validate');
const { objectId } = require('../../utils/common');
const { z } = require('zod');
const { protect, can } = require('../../middleware/auth');

const idParam = z.object({ id: objectId });

const products = router;
products.use(protect, can('products:manage'));
products.get('/', validate(c.schemas.listQuery, 'query'), c.list);
products.post('/', validate(c.schemas.productBody), c.create);
products.get('/:id', validate(idParam, 'params'), c.getOne);
products.put('/:id', validate(idParam, 'params'), validate(c.schemas.productBody.partial()), c.update);
products.delete('/:id', validate(idParam, 'params'), c.remove);

const categories = require('express').Router();
categories.use(protect, can('products:manage'));
categories.get('/', c.catList);
categories.post('/', validate(c.schemas.categoryBody), c.catCreate);
categories.put('/:id', validate(idParam, 'params'), validate(c.schemas.categoryBody.partial()), c.catUpdate);
categories.delete('/:id', validate(idParam, 'params'), c.catRemove);

module.exports = { products, categories };
