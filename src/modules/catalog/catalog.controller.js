const { z } = require('zod');
const { Product, Category } = require('../../models/Product');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok, created } = require('../../utils/response');
const { logAudit } = require('../../utils/audit');
const { objectId, pagination, escapeRegex, slugify, pageMeta } = require('../../utils/common');

const money = z.coerce.number().int().min(0); // paise
const optStr = (n = 300) => z.string().trim().max(n).optional().or(z.literal(''));

const productBody = z.object({
  name: z.string().trim().min(2).max(200),
  sku: optStr(60),
  category: objectId,
  brand: optStr(80),
  unit: z.string().trim().max(20).default('Nos'),
  hsn: optStr(20),
  gstPercent: z.coerce.number().min(0).max(100).default(18),
  price: money,
  mrp: money.optional(),
  stock: z.coerce.number().default(0),
  lowStockThreshold: z.coerce.number().min(0).default(3),
  shortDescription: optStr(400),
  description: optStr(5000),
  badge: optStr(40),
  specs: z.array(z.object({ label: z.string().trim().max(80), value: z.string().trim().max(300) })).max(40).optional(),
  finishes: z.array(z.string().trim().max(60)).max(30).optional(),
  sizes: z.array(z.string().trim().max(60)).max(30).optional(),
  isFeatured: z.boolean().optional(),
  isSignature: z.boolean().optional(),
  isActive: z.boolean().optional(),
  showOnWebsite: z.boolean().optional(),
  seo: z.object({ title: optStr(120), description: optStr(300) }).optional(),
});

const categoryBody = z.object({
  name: z.string().trim().min(2).max(120),
  shortName: optStr(60),
  tagline: optStr(200),
  description: optStr(1000),
  order: z.coerce.number().int().default(0),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const listQuery = pagination.extend({
  category: objectId.optional(),
  active: z.enum(['true', 'false']).optional(),
  lowStock: z.enum(['true']).optional(),
  sort: z.enum(['name', '-createdAt', 'price', '-price', 'stock']).default('-createdAt'),
});

async function uniqueSlug(name, excludeId) {
  const base = slugify(name) || 'product';
  let slug = base;
  let i = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await Product.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    i += 1;
    slug = `${base}-${i}`;
  }
  return slug;
}

const cleanEmpty = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''));

const list = asyncHandler(async (req, res) => {
  const { page, limit, q, category, active, lowStock, sort } = req.query;
  const filter = { deletedAt: null };
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { brand: rx }];
  }
  if (category) filter.category = category;
  if (active) filter.isActive = active === 'true';
  if (lowStock) filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] };

  const [rows, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort(sort === 'name' ? { name: 1 } : sort.startsWith('-') ? { [sort.slice(1)]: -1 } : { [sort]: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  return ok(res, rows, 'OK', 200, pageMeta(page, limit, total));
});

const getOne = asyncHandler(async (req, res) => {
  const p = await Product.findOne({ _id: req.params.id, deletedAt: null }).populate('category', 'name slug');
  if (!p) throw ApiError.notFound('Product not found');
  return ok(res, p);
});

const create = asyncHandler(async (req, res) => {
  const body = cleanEmpty(req.body);
  if (!(await Category.exists({ _id: body.category }))) throw ApiError.badRequest('Category not found');
  if (body.sku) body.sku = body.sku.toUpperCase();
  const p = await Product.create({ ...body, slug: await uniqueSlug(body.name) });
  await logAudit(req, { action: 'product.create', entity: 'Product', entityId: p._id, summary: p.name });
  return created(res, p, 'Product created');
});

const update = asyncHandler(async (req, res) => {
  const p = await Product.findOne({ _id: req.params.id, deletedAt: null });
  if (!p) throw ApiError.notFound('Product not found');
  const body = cleanEmpty(req.body);
  if (body.category && !(await Category.exists({ _id: body.category }))) throw ApiError.badRequest('Category not found');
  if (body.sku) body.sku = body.sku.toUpperCase();
  const before = { name: p.name, price: p.price, stock: p.stock };
  if (body.name && body.name !== p.name) p.slug = await uniqueSlug(body.name, p._id);
  Object.assign(p, body);
  await p.save();
  await logAudit(req, { action: 'product.update', entity: 'Product', entityId: p._id, summary: p.name, before, after: { name: p.name, price: p.price, stock: p.stock } });
  return ok(res, p, 'Product updated');
});

const remove = asyncHandler(async (req, res) => {
  const p = await Product.findOne({ _id: req.params.id, deletedAt: null });
  if (!p) throw ApiError.notFound('Product not found');
  p.deletedAt = new Date();
  p.isActive = false;
  p.sku = undefined; // free the SKU for reuse
  await p.save();
  await logAudit(req, { action: 'product.delete', entity: 'Product', entityId: p._id, summary: p.name });
  return ok(res, null, 'Product deleted');
});

/* ---- Categories ---- */
const catList = asyncHandler(async (_req, res) => {
  const [cats, counts] = await Promise.all([
    Category.find().sort({ order: 1, name: 1 }),
    Product.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  return ok(res, cats.map((c) => ({ ...c.toObject(), productCount: map[String(c._id)] || 0 })));
});

const catCreate = asyncHandler(async (req, res) => {
  let slug = slugify(req.body.name);
  let i = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await Category.exists({ slug })) { i += 1; slug = `${slugify(req.body.name)}-${i}`; }
  const c = await Category.create({ ...cleanEmpty(req.body), slug });
  return created(res, c, 'Category created');
});

const catUpdate = asyncHandler(async (req, res) => {
  const c = await Category.findById(req.params.id);
  if (!c) throw ApiError.notFound('Category not found');
  Object.assign(c, cleanEmpty(req.body));
  await c.save();
  return ok(res, c, 'Category updated');
});

const catRemove = asyncHandler(async (req, res) => {
  if (await Product.exists({ category: req.params.id, deletedAt: null })) {
    throw ApiError.conflict('This category still has products. Move or delete them first.');
  }
  await Category.deleteOne({ _id: req.params.id });
  return ok(res, null, 'Category deleted');
});

module.exports = {
  schemas: { productBody, categoryBody, listQuery },
  list, getOne, create, update, remove,
  catList, catCreate, catUpdate, catRemove,
};
