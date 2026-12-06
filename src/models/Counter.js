const mongoose = require('mongoose');

/**
 * Atomic, per-financial-year document numbering.
 * Example: GS/QT/2026-27/0001  (financial year runs 1 Apr to 31 Mar, IST)
 */
const counterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // e.g. "QT:2026-27"
  seq: { type: Number, default: 0 },
});

function financialYear(date = new Date()) {
  const ist = new Date(date.getTime() + 5.5 * 3600 * 1000);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth(); // 0 = Jan
  const start = m >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

counterSchema.statics.financialYear = financialYear;

/**
 * @param {string} type  QT | PO | INV
 * @param {string} [format] pattern with {prefix} {type} {fy} {seq}
 */
counterSchema.statics.next = async function next(type, { date = new Date(), prefix = 'GS', pad = 4 } = {}) {
  const fy = financialYear(date);
  const doc = await this.findOneAndUpdate(
    { key: `${type}:${fy}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `${prefix}/${type}/${fy}/${String(doc.seq).padStart(pad, '0')}`;
};

module.exports = mongoose.model('Counter', counterSchema);
