const { Quotation, PurchaseOrder, Bill, Payment } = require('../../models/Documents');
const { Customer, Supplier } = require('../../models/Party');
const { Product } = require('../../models/Product');
const Counter = require('../../models/Counter');
const Setting = require('../../models/Setting');
const ApiError = require('../../utils/ApiError');
const asyncHandler = require('../../utils/asyncHandler');
const { ok, created } = require('../../utils/response');
const { logAudit } = require('../../utils/audit');
const { escapeRegex, pageMeta } = require('../../utils/common');
const { computeDocument } = require('../../utils/docCalc');
const { formatIN } = require('../../utils/money');
const pdf = require('./pdf');
const { DEFAULT_TEMPLATE } = require('../../constants/quotationTemplate');

const TYPES = {
  quotation: {
    Model: Quotation, code: 'QT', label: 'Quotation', party: 'customer', snap: 'customerSnapshot', PartyModel: Customer,
    statuses: ['draft', 'sent', 'accepted', 'rejected', 'expired'], waKey: 'quotation',
  },
  'purchase-order': {
    Model: PurchaseOrder, code: 'PO', label: 'Purchase Order', party: 'supplier', snap: 'supplierSnapshot', PartyModel: Supplier,
    statuses: ['draft', 'sent', 'received', 'cancelled'], waKey: 'purchaseOrder',
  },
  bill: {
    Model: Bill, code: 'INV', label: 'Bill', party: 'customer', snap: 'customerSnapshot', PartyModel: Customer,
    statuses: ['draft', 'finalized', 'cancelled'], waKey: 'bill',
  },
};

const FIELDS = [
  'date', 'validTill', 'expectedDelivery', 'dueDate', 'interState', 'subject', 'subtitle', 'introTitle', 'introNote',
  'referenceNo', 'placeOfSupply', 'paymentTerms', 'details', 'billTo', 'shipTo', 'notes', 'terms',
  'productName', 'systemType', 'brandLogo', 'parts', 'sections',
];

const clean = (o = {}) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined));

function snapshotOf(p) {
  const a = p.address || {};
  return {
    name: p.name, contactPerson: p.contactPerson, phone: p.phone, whatsapp: p.whatsapp, email: p.email,
    gstin: p.gstin, pan: p.pan,
    address: [a.line1, a.line2, [a.city, a.state].filter(Boolean).join(', '), a.pincode].filter(Boolean).join(', '),
    state: a.state, stateCode: a.stateCode,
  };
}

async function loadSettings() {
  return (await Setting.get()).toObject();
}

const fmtDate = (d) => {
  if (!d) return '-';
  const ist = new Date(new Date(d).getTime() + 5.5 * 3600 * 1000);
  return `${String(ist.getUTCDate()).padStart(2, '0')}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${ist.getUTCFullYear()}`;
};

/** Adjust product stock for line items. sign: +1 add, -1 deduct. */
async function adjustStock(items, sign) {
  const ops = items
    .filter((i) => i.product)
    .map((i) => ({ updateOne: { filter: { _id: i.product }, update: { $inc: { stock: sign * i.qty } } } }));
  if (ops.length) await Product.bulkWrite(ops);
}

async function buildPayload(cfg, body, settings, existing) {
  const partyDoc = await cfg.PartyModel.findOne({ _id: body.party, deletedAt: null });
  if (!partyDoc) throw ApiError.badRequest(`${cfg.party === 'supplier' ? 'Supplier' : 'Customer'} not found`);

  const snapshot = { ...snapshotOf(partyDoc), ...clean(body.partyOverride) };

  let interState = body.interState;
  if (interState === undefined) {
    const mine = settings.company?.stateCode;
    const theirs = snapshot.stateCode;
    interState = Boolean(mine && theirs && String(mine) !== String(theirs));
  }

  const { items, totals } = computeDocument(
    body.items.map((i) => ({ ...clean(i), product: i.product || undefined, group: i.group || '' })),
    { interState }
  );

  const payload = { [cfg.party]: partyDoc._id, [cfg.snap]: snapshot, items, totals, interState };
  FIELDS.forEach((f) => {
    if (f === 'interState') return;
    if (body[f] !== undefined) payload[f] = body[f] === '' ? undefined : body[f];
  });
  if (!payload.terms && !existing) payload.terms = settings.company?.terms;
  if (body.brandLogo === null) payload.brandLogo = undefined;

  // New quotations start from the saved template (fixed parts), unless the client sent its own
  if (cfg.code === 'QT' && !existing) {
    const tpl = settings.quotationTemplate || DEFAULT_TEMPLATE;
    ['subtitle', 'introNote', 'productName', 'systemType', 'details', 'brandLogo', 'parts', 'sections'].forEach((k) => {
      if (payload[k] === undefined && tpl[k] !== undefined) payload[k] = tpl[k];
    });
  }
  return payload;
}

function makeController(typeKey) {
  const cfg = TYPES[typeKey];
  const { Model } = cfg;

  const populateParty = (q) => q.populate(cfg.party, 'name phone whatsapp email gstin');
  const out = (d) => {
    const o = d.toObject ? d.toObject() : d;
    return { ...o, party: o[cfg.party] };
  };

  const findOrFail = async (id, populate = true) => {
    let q = Model.findOne({ _id: id, deletedAt: null });
    if (populate) q = populateParty(q);
    const d = await q;
    if (!d) throw ApiError.notFound(`${cfg.label} not found`);
    return d;
  };

  const list = asyncHandler(async (req, res) => {
    const { page, limit, q, status, party, from, to, paymentStatus } = req.query;
    const filter = { deletedAt: null };
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (party) filter[cfg.party] = party;
    if (from || to) filter.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: new Date(to.getTime() + 86399999) } : {}) };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ number: rx }, { [`${cfg.snap}.name`]: rx }, { subject: rx }];
    }
    const [rows, total, agg] = await Promise.all([
      Model.find(filter).sort({ date: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).select('-items'),
      Model.countDocuments(filter),
      Model.aggregate([{ $match: filter }, { $group: { _id: null, sum: { $sum: '$totals.grandTotal' }, paid: { $sum: { $ifNull: ['$amountPaid', 0] } } } }]),
    ]);
    return ok(res, rows.map(out), 'OK', 200, { ...pageMeta(page, limit, total), sum: agg[0]?.sum || 0, paid: agg[0]?.paid || 0 });
  });

  const getOne = asyncHandler(async (req, res) => {
    const d = await findOrFail(req.params.id);
    const payload = out(d);
    if (typeKey === 'bill') payload.payments = await Payment.find({ bill: d._id, voidedAt: null }).sort({ date: -1 });
    return ok(res, payload);
  });

  const create = asyncHandler(async (req, res) => {
    const settings = await loadSettings();
    const payload = await buildPayload(cfg, req.body, settings);
    payload.number =
      req.body.number ||
      (await Counter.next(cfg.code, { prefix: settings.numbering?.prefix || 'GSE', pad: settings.numbering?.pad || 3, date: payload.date || new Date() }));
    payload.createdBy = req.user._id;
    if (typeKey === 'quotation' && !payload.validTill) {
      const days = settings.documents?.quotationValidityDays || 15;
      payload.validTill = new Date((payload.date ? new Date(payload.date) : new Date()).getTime() + days * 86400000);
    }
    const d = await Model.create(payload);
    await logAudit(req, { action: `${typeKey}.create`, entity: cfg.label, entityId: d._id, summary: d.number });
    return created(res, out(await populateParty(Model.findById(d._id))), `${cfg.label} created`);
  });

  const update = asyncHandler(async (req, res) => {
    const d = await findOrFail(req.params.id, false);
    const settings = await loadSettings();
    const payload = await buildPayload(cfg, req.body, settings, d);

    if (req.body.number && req.body.number !== d.number) {
      if (await Model.exists({ number: req.body.number, _id: { $ne: d._id } })) throw ApiError.conflict(`Number ${req.body.number} already exists`);
      payload.number = req.body.number;
    }

    const before = { number: d.number, total: d.totals?.grandTotal };

    // Keep stock correct when a finalized bill's items are edited
    if (typeKey === 'bill' && d.stockReduced) {
      await adjustStock(d.items, +1);
      await adjustStock(payload.items, -1);
    }
    // Reset optional fields that were cleared
    ['validTill', 'expectedDelivery', 'dueDate'].forEach((f) => {
      if (req.body[f] === null) payload[f] = undefined;
    });

    d.set(payload);
    d.updatedBy = req.user._id;
    await d.save();
    await logAudit(req, { action: `${typeKey}.update`, entity: cfg.label, entityId: d._id, summary: d.number, before, after: { number: d.number, total: d.totals?.grandTotal } });
    return ok(res, out(await populateParty(Model.findById(d._id))), `${cfg.label} updated`);
  });

  const setStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!cfg.statuses.includes(status)) throw ApiError.badRequest(`Status must be one of: ${cfg.statuses.join(', ')}`);
    const d = await findOrFail(req.params.id, false);
    const settings = await loadSettings();
    const prev = d.status;

    if (typeKey === 'bill') {
      if (status === 'finalized' && !d.stockReduced && settings.documents?.reduceStockOnBill) {
        await adjustStock(d.items, -1);
        d.stockReduced = true;
      }
      if (status === 'cancelled' && d.stockReduced) {
        await adjustStock(d.items, +1);
        d.stockReduced = false;
      }
    }
    if (typeKey === 'purchase-order' && status === 'received' && prev !== 'received') {
      await adjustStock(d.items, +1);
      d.receivedAt = new Date();
    }
    if (typeKey === 'purchase-order' && prev === 'received' && status !== 'received') {
      await adjustStock(d.items, -1);
      d.receivedAt = undefined;
    }

    d.status = status;
    await d.save();
    await logAudit(req, { action: `${typeKey}.status`, entity: cfg.label, entityId: d._id, summary: `${d.number}: ${prev} -> ${status}` });
    return ok(res, out(await populateParty(Model.findById(d._id))), `Marked ${status}`);
  });

  const remove = asyncHandler(async (req, res) => {
    const d = await findOrFail(req.params.id, false);
    if (typeKey === 'bill' && (d.amountPaid > 0 || d.status === 'finalized')) {
      throw ApiError.conflict('A finalized or paid bill cannot be deleted. Cancel it instead.');
    }
    d.deletedAt = new Date();
    await d.save();
    await logAudit(req, { action: `${typeKey}.delete`, entity: cfg.label, entityId: d._id, summary: d.number });
    return ok(res, null, `${cfg.label} deleted`);
  });

  const duplicate = asyncHandler(async (req, res) => {
    const src = await findOrFail(req.params.id, false);
    const settings = await loadSettings();
    const o = src.toObject();
    ['_id', 'id', 'createdAt', 'updatedAt', 'shared', 'convertedToBill', 'quotation', 'receivedAt', 'deletedAt', '__v', 'amountPaid', 'stockReduced', 'paymentStatus'].forEach((k) => delete o[k]);
    o.number = await Counter.next(cfg.code, { prefix: settings.numbering?.prefix || 'GSE', pad: settings.numbering?.pad || 3 });
    o.date = new Date();
    o.status = 'draft';
    o.createdBy = req.user._id;
    const d = await Model.create(o);
    await logAudit(req, { action: `${typeKey}.duplicate`, entity: cfg.label, entityId: d._id, summary: `${src.number} -> ${d.number}` });
    return created(res, out(await populateParty(Model.findById(d._id))), `Duplicated as ${d.number}`);
  });

  const convertToBill = asyncHandler(async (req, res) => {
    const q = await findOrFail(req.params.id, false);
    if (q.convertedToBill) throw ApiError.conflict('This quotation was already converted to a bill');
    const settings = await loadSettings();
    const o = q.toObject();
    const bill = await Bill.create({
      number: await Counter.next('INV', { prefix: settings.numbering?.prefix || 'GSE', pad: settings.numbering?.pad || 3 }),
      date: new Date(),
      customer: o.customer, customerSnapshot: o.customerSnapshot, quotation: q._id,
      items: o.items, totals: o.totals, interState: o.interState,
      subject: o.subject, subtitle: o.subtitle, introTitle: o.introTitle, introNote: o.introNote,
      referenceNo: o.referenceNo || q.number, placeOfSupply: o.placeOfSupply, paymentTerms: o.paymentTerms,
      details: o.details, billTo: o.billTo, shipTo: o.shipTo, notes: o.notes, terms: o.terms,
      createdBy: req.user._id,
    });
    q.convertedToBill = bill._id;
    q.status = 'accepted';
    await q.save();
    await logAudit(req, { action: 'quotation.convert', entity: 'Quotation', entityId: q._id, summary: `${q.number} -> ${bill.number}` });
    return created(res, { billId: bill._id, number: bill.number }, `Bill ${bill.number} created`);
  });

  const toPlain = async (id) => {
    const d = await findOrFail(id, false);
    return d.toObject();
  };

  const pdfDownload = asyncHandler(async (req, res) => {
    const [d, settings] = await Promise.all([toPlain(req.params.id), loadSettings()]);
    const buf = await pdf.generate(typeKey, d, settings);
    const fileName = `${d.number.replace(/[^A-Za-z0-9._-]+/g, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="${fileName}"`);
    res.setHeader('Content-Length', buf.length);
    res.end(buf);
  });

  const whatsapp = asyncHandler(async (req, res) => {
    const [d, settings] = await Promise.all([toPlain(req.params.id), loadSettings()]);
    const snap = d[cfg.snap] || {};
    const tpl = settings.whatsappTemplates?.[cfg.waKey] || 'Hello {customer}, {docNo} for {amount}.';
    const message = tpl
      .replace(/\{customer\}/g, snap.name || '')
      .replace(/\{docNo\}/g, d.number)
      .replace(/\{amount\}/g, `Rs. ${formatIN(d.totals?.grandTotal || 0)}`)
      .replace(/\{validTill\}/g, fmtDate(d.validTill || d.expectedDelivery || d.dueDate));
    let phone = String(snap.whatsapp || snap.phone || '').replace(/\D/g, '');
    if (phone.length === 11 && phone.startsWith('0')) phone = phone.slice(1);
    if (phone.length === 10) phone = `91${phone}`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    return ok(res, {
      url, message, phone: phone || null,
      hint: 'Download the PDF, attach it manually in WhatsApp, then press Send.',
      missingPhone: !phone,
    });
  });

  const share = asyncHandler(async (req, res) => {
    const d = await findOrFail(req.params.id, false);
    d.shared = req.body.shared ? { sharedAt: new Date(), sharedBy: req.user._id, sharedByName: req.user.name } : undefined;
    await d.save();
    await logAudit(req, { action: `${typeKey}.share`, entity: cfg.label, entityId: d._id, summary: `${d.number} ${req.body.shared ? 'marked shared' : 'share cleared'}` });
    return ok(res, { shared: d.shared || null }, req.body.shared ? 'Marked as shared' : 'Share cleared');
  });

  /* ---- Bill payments ---- */
  const recalcPaid = async (bill) => {
    const pays = await Payment.find({ bill: bill._id, voidedAt: null });
    bill.amountPaid = pays.reduce((s, p) => s + p.amount, 0);
    const total = bill.totals?.grandTotal || 0;
    bill.paymentStatus = bill.amountPaid <= 0 ? 'unpaid' : bill.amountPaid >= total ? 'paid' : 'partial';
    await bill.save();
  };

  const addPayment = asyncHandler(async (req, res) => {
    const bill = await findOrFail(req.params.id, false);
    if (bill.status === 'cancelled') throw ApiError.badRequest('Cannot record payment on a cancelled bill');
    const balance = Math.max(0, (bill.totals?.grandTotal || 0) - (bill.amountPaid || 0));
    if (req.body.amount > balance) throw ApiError.badRequest(`Amount exceeds the balance due (${formatIN(balance, { symbol: true })})`);
    const p = await Payment.create({ ...clean(req.body), bill: bill._id, customer: bill.customer, recordedBy: req.user._id });
    await recalcPaid(bill);
    await logAudit(req, { action: 'bill.payment', entity: 'Bill', entityId: bill._id, summary: `${bill.number}: ${formatIN(p.amount, { symbol: true })}` });
    return created(res, { payment: p, amountPaid: bill.amountPaid, paymentStatus: bill.paymentStatus }, 'Payment recorded');
  });

  const voidPayment = asyncHandler(async (req, res) => {
    const bill = await findOrFail(req.params.id, false);
    const p = await Payment.findOne({ _id: req.params.paymentId, bill: bill._id, voidedAt: null });
    if (!p) throw ApiError.notFound('Payment not found');
    p.voidedAt = new Date();
    await p.save();
    await recalcPaid(bill);
    await logAudit(req, { action: 'bill.payment_void', entity: 'Bill', entityId: bill._id, summary: `${bill.number}: voided ${formatIN(p.amount, { symbol: true })}` });
    return ok(res, { amountPaid: bill.amountPaid, paymentStatus: bill.paymentStatus }, 'Payment removed');
  });

  const getTemplate = asyncHandler(async (_req, res) => {
    const settings = await loadSettings();
    return ok(res, { template: settings.quotationTemplate || DEFAULT_TEMPLATE, isCustom: Boolean(settings.quotationTemplate) });
  });

  const saveTemplate = asyncHandler(async (req, res) => {
    await Setting.get();
    await Setting.updateOne({ key: 'main' }, { $set: { quotationTemplate: req.body } });
    await logAudit(req, { action: 'quotation.template_save', entity: 'Setting', summary: 'Default quotation template updated' });
    return ok(res, { template: req.body, isCustom: true }, 'Saved as the default for new quotations');
  });

  const resetTemplate = asyncHandler(async (req, res) => {
    await Setting.get();
    await Setting.updateOne({ key: 'main' }, { $unset: { quotationTemplate: '' } });
    await logAudit(req, { action: 'quotation.template_reset', entity: 'Setting', summary: 'Default quotation template reset' });
    return ok(res, { template: DEFAULT_TEMPLATE, isCustom: false }, 'Template reset to the built-in default');
  });

  return { getTemplate, saveTemplate, resetTemplate, list, getOne, create, update, setStatus, remove, duplicate, convertToBill, pdfDownload, whatsapp, share, addPayment, voidPayment };
}

module.exports = { TYPES, makeController };
