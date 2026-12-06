const express = require('express');
const { z } = require('zod');
const Setting = require('../../models/Setting');
const asyncHandler = require('../../utils/asyncHandler');
const { ok } = require('../../utils/response');
const { logAudit } = require('../../utils/audit');
const validate = require('../../middleware/validate');
const { protect, can } = require('../../middleware/auth');

const s = (n = 500) => z.string().trim().max(n);
const body = z
  .object({
    company: z
      .object({
        name: s(160), shortName: s(20), tagline: s(200), gstin: s(20), pan: s(12), website: s(120), email: s(120),
        phone: z.array(s(20)).max(6), address: s(500), state: s(60), stateCode: s(4), terms: s(5000),
        bank: z.object({ name: s(120), accountName: s(120), accountNumber: s(40), ifsc: s(20), branch: s(120), upi: s(80) }).partial(),
      })
      .partial(),
    numbering: z.object({ prefix: s(10), pad: z.coerce.number().int().min(1).max(8) }).partial(),
    documents: z
      .object({
        storePdfOnCloudinary: z.boolean(), reduceStockOnBill: z.boolean(),
        quotationValidityDays: z.coerce.number().int().min(1).max(365),
      })
      .partial(),
    whatsappTemplates: z.object({ quotation: s(1000), purchaseOrder: s(1000), bill: s(1000) }).partial(),
  })
  .partial();

/** { a: { b: 1 } } -> { 'a.b': 1 } (arrays are kept whole) */
function flatten(obj, prefix = '', out = {}) {
  Object.entries(obj).forEach(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  });
  return out;
}

const router = express.Router();
router.use(protect, can('settings:manage'));

router.get('/', asyncHandler(async (_req, res) => ok(res, await Setting.get())));

router.put(
  '/',
  validate(body),
  asyncHandler(async (req, res) => {
    await Setting.get();
    const updated = await Setting.findOneAndUpdate({ key: 'main' }, { $set: flatten(req.body) }, { new: true });
    await logAudit(req, { action: 'settings.update', entity: 'Setting', entityId: updated._id, summary: Object.keys(req.body).join(', ') });
    return ok(res, updated, 'Settings saved');
  })
);

module.exports = router;
