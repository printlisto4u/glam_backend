const { z } = require('zod');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok, created } = require('../../utils/response');
const { logAudit } = require('../../utils/audit');
const { objectId, pagination, escapeRegex, pageMeta } = require('../../utils/common');
const { Customer, Supplier } = require('../../models/Party');
const { Quotation, PurchaseOrder, Bill } = require('../../models/Documents');

const opt = (n = 300) => z.string().trim().max(n).optional().or(z.literal(''));

const partyBody = z.object({
  name: z.string().trim().min(2).max(160),
  contactPerson: opt(100),
  phone: opt(20),
  whatsapp: opt(20),
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
  gstin: opt(20),
  pan: opt(12),
  address: z
    .object({ line1: opt(200), line2: opt(200), city: opt(80), state: opt(60), stateCode: opt(4), pincode: opt(10) })
    .optional(),
  notes: opt(1000),
  isActive: z.boolean().optional(),
});

const idParam = z.object({ id: objectId });
const listQuery = pagination;

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''));

function makeController(Model, label, history) {
  const list = asyncHandler(async (req, res) => {
    const { page, limit, q } = req.query;
    const filter = { deletedAt: null };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { email: rx }, { gstin: rx }];
    }
    const [rows, total] = await Promise.all([
      Model.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit),
      Model.countDocuments(filter),
    ]);
    return ok(res, rows, 'OK', 200, pageMeta(page, limit, total));
  });

  const getOne = asyncHandler(async (req, res) => {
    const p = await Model.findOne({ _id: req.params.id, deletedAt: null });
    if (!p) throw ApiError.notFound(`${label} not found`);
    const docs = await history(p._id);
    return ok(res, { party: p, history: docs });
  });

  const create = asyncHandler(async (req, res) => {
    const p = await Model.create(clean(req.body));
    await logAudit(req, { action: `${label.toLowerCase()}.create`, entity: label, entityId: p._id, summary: p.name });
    return created(res, p, `${label} created`);
  });

  const update = asyncHandler(async (req, res) => {
    const p = await Model.findOne({ _id: req.params.id, deletedAt: null });
    if (!p) throw ApiError.notFound(`${label} not found`);
    Object.assign(p, req.body);
    await p.save();
    await logAudit(req, { action: `${label.toLowerCase()}.update`, entity: label, entityId: p._id, summary: p.name });
    return ok(res, p, `${label} updated`);
  });

  const remove = asyncHandler(async (req, res) => {
    const p = await Model.findOne({ _id: req.params.id, deletedAt: null });
    if (!p) throw ApiError.notFound(`${label} not found`);
    p.deletedAt = new Date();
    p.isActive = false;
    await p.save();
    await logAudit(req, { action: `${label.toLowerCase()}.delete`, entity: label, entityId: p._id, summary: p.name });
    return ok(res, null, `${label} deleted`);
  });

  return { list, getOne, create, update, remove };
}

/** Full document history + totals for a profile page. */
const summarise = (rows) => ({
  rows,
  count: rows.length,
  total: rows.reduce((s, r) => s + (r.totals?.grandTotal || 0), 0),
});

const customerHistory = async (id) => {
  const [quotations, bills] = await Promise.all([
    Quotation.find({ customer: id, deletedAt: null }).sort({ date: -1 }).limit(100).select('number date status totals').lean(),
    Bill.find({ customer: id, deletedAt: null }).sort({ date: -1 }).limit(100).select('number date status paymentStatus amountPaid totals').lean(),
  ]);
  const billed = bills.filter((b) => b.status !== 'cancelled');
  return {
    quotations: summarise(quotations),
    bills: { ...summarise(bills), paid: billed.reduce((s, b) => s + (b.amountPaid || 0), 0), outstanding: billed.reduce((s, b) => s + Math.max(0, (b.totals?.grandTotal || 0) - (b.amountPaid || 0)), 0) },
  };
};

const supplierHistory = async (id) => {
  const orders = await PurchaseOrder.find({ supplier: id, deletedAt: null }).sort({ date: -1 }).limit(100).select('number date status totals').lean();
  return { purchaseOrders: summarise(orders) };
};

const customers = makeController(Customer, 'Customer', customerHistory);
const suppliers = makeController(Supplier, 'Supplier', supplierHistory);

module.exports = { schemas: { partyBody, idParam, listQuery }, customers, suppliers };
