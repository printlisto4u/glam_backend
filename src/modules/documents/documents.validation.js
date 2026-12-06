const { z } = require('zod');
const { objectId, pagination } = require('../../utils/common');

const opt = (n = 500) => z.string().trim().max(n).optional().or(z.literal(''));
const date = z.coerce.date();

const item = z.object({
  product: objectId.optional().nullable(),
  group: opt(120),
  part: opt(4),
  extra: z.record(z.string().max(300)).optional(),
  name: z.string().trim().min(1, 'Item name is required').max(300),
  sku: opt(60),
  hsn: opt(20),
  description: opt(1500),
  qty: z.coerce.number().positive('Quantity must be more than 0').max(10_000_000),
  unit: z.string().trim().max(20).default('Nos'),
  rate: z.coerce.number().int('Rate must be in paise').min(0),
  discountPercent: z.coerce.number().min(0).max(100).default(0),
  gstPercent: z.coerce.number().min(0).max(100).default(18),
});

const snap = z
  .object({
    name: opt(160), contactPerson: opt(100), phone: opt(30), whatsapp: opt(30), email: opt(120),
    gstin: opt(20), pan: opt(12), address: opt(500), state: opt(60), stateCode: opt(4),
  })
  .partial();

const img = z.object({ url: z.string().trim().url().max(600), publicId: z.string().trim().max(250) });

const column = z.object({ key: z.string().trim().regex(/^[A-Za-z0-9_]{1,30}$/, 'Invalid column key'), label: opt(80) });

const part = z.object({
  code: z.string().trim().min(1).max(4),
  title: opt(300), description: opt(500), boqHeading: opt(300), summaryLabel: opt(200), hsn: opt(20),
  lumpSum: z.boolean().optional(),
  columns: z.array(column).min(1).max(14),
  totalLabel: opt(200), grandLabel: opt(200), footnote: opt(1000),
});

const sectionColumn = z.object({ label: opt(120), align: z.enum(['left', 'center', 'right']).default('left'), weight: z.coerce.number().min(0.1).max(20).default(1) });

const section = z.object({
  type: z.enum(['table', 'clauses', 'bullets', 'text', 'bank', 'authorisation', 'acceptance', 'pagebreak', 'summary', 'priceSchedule', 'boq']),
  title: opt(300),
  note: opt(1500),
  body: opt(8000),
  columns: z.array(sectionColumn).max(12).optional(),
  rows: z.array(z.union([z.array(z.string().max(1500)).max(12), z.object({ label: opt(200), text: opt(3000) })])).max(300).optional(),
  items: z.array(z.string().max(1500)).max(100).optional(),
  signers: z
    .array(z.object({ role: opt(80), dept: opt(120), name: opt(120), date: opt(40), signature: img.nullable().optional() }))
    .max(4)
    .optional(),
});

const templateFields = {
  subtitle: opt(300), introNote: opt(3000), productName: opt(200), systemType: opt(80),
  details: z.array(z.object({ label: z.string().trim().max(80), value: z.string().trim().max(300) })).max(30).optional(),
  brandLogo: img.nullable().optional(),
  parts: z.array(part).max(8).optional(),
  sections: z.array(section).max(80).optional(),
};

const documentBody = z.object({
  ...templateFields,
  number: z.string().trim().max(40).optional().or(z.literal('')),
  date: date.optional(),
  validTill: date.optional().nullable(),
  expectedDelivery: date.optional().nullable(),
  dueDate: date.optional().nullable(),
  party: objectId,
  partyOverride: snap.optional(),
  interState: z.boolean().optional(),

  subject: opt(300),
  introTitle: opt(300),
  referenceNo: opt(200),
  placeOfSupply: opt(120),
  paymentTerms: opt(500),

  billTo: snap.optional(),
  shipTo: z.object({ name: opt(160), address: opt(500), contact: opt(120) }).optional(),

  notes: opt(3000),
  terms: opt(5000),
  items: z.array(item).min(1, 'Add at least one item').max(300),
});

const listQuery = pagination.extend({
  status: z.string().trim().max(20).optional(),
  party: objectId.optional(),
  from: date.optional(),
  to: date.optional(),
  paymentStatus: z.enum(['unpaid', 'partial', 'paid']).optional(),
});

const idParam = z.object({ id: objectId });
const payParam = z.object({ id: objectId, paymentId: objectId });
const statusBody = z.object({ status: z.string().trim().min(2).max(20) });
const shareBody = z.object({ shared: z.boolean() });
const pdfQuery = z.object({ download: z.enum(['1', '0']).optional() });

const paymentBody = z.object({
  amount: z.coerce.number().int().min(1, 'Amount must be more than 0'),
  method: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'cheque', 'other']).default('cash'),
  date: date.optional(),
  reference: opt(100),
  note: opt(300),
});

const templateBody = z.object(templateFields);

module.exports = { templateBody, documentBody, listQuery, idParam, payParam, statusBody, shareBody, pdfQuery, paymentBody };
