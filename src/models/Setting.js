const mongoose = require('mongoose');

/**
 * Singleton settings document (key = "main"). Money in paise.
 * Times are HH:mm in Asia/Kolkata.
 */
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },

    company: {
      name: { type: String, default: 'Glam Sugga Enterprises' },
      shortName: { type: String, default: 'GSE' },
      tagline: { type: String, default: 'Where Light Becomes Luxury' },
      gstin: String,
      pan: String,
      website: String,
      phone: { type: [String], default: ['08295620112', '9262226561', '9973316316'] },
      email: String,
      address: {
        type: String,
        default:
          'Park, Check Post, General Airstage Gallery, Boring Road, beside S.K. Puri, Patna, Bihar 800001',
      },
      state: { type: String, default: 'Bihar' },
      stateCode: { type: String, default: '10' },
      logo: { url: String, publicId: String },
      signature: { url: String, publicId: String },
      brandLogo: { url: String, publicId: String },
      bank: { name: String, accountName: String, accountNumber: String, ifsc: String, branch: String, upi: String },
      terms: { type: String, default: '1. Goods once sold will not be taken back.\n2. Prices are subject to change without notice.' },
    },

    numbering: {
      prefix: { type: String, default: 'GSE' },
      pad: { type: Number, default: 3 },
    },

    attendance: {
      shiftStart: { type: String, default: '10:30' },
      shiftEnd: { type: String, default: '19:30' },
      graceMinutes: { type: Number, default: 15 },
      halfDayMinHours: { type: Number, default: 4 },
      fullDayMinHours: { type: Number, default: 7 },
      weekOffs: { type: [Number], default: [0] },
      allowMultipleSessions: { type: Boolean, default: false },
      locationRequired: { type: Boolean, default: false },
      geofence: {
        enabled: { type: Boolean, default: false },
        lat: Number,
        lng: Number,
        radiusMeters: { type: Number, default: 150 },
      },
      autoAbsentTime: { type: String, default: '23:30' },
    },

    leave: {
      allowPastDays: { type: Number, default: 0 },
      allowNegativeBalance: { type: Boolean, default: false },
      yearStartMonth: { type: Number, default: 4 }, // April
    },

    quotationTemplate: { type: mongoose.Schema.Types.Mixed }, // saved defaults for new quotations (parts, sections, texts)

    holidays: [{ date: String, name: String }], // date YYYY-MM-DD

    documents: {
      storePdfOnCloudinary: { type: Boolean, default: false },
      reduceStockOnBill: { type: Boolean, default: true },
      quotationValidityDays: { type: Number, default: 15 },
    },

    whatsappTemplates: {
      quotation: {
        type: String,
        default:
          'Hello {customer}, thank you for your interest in Glam Sugga Enterprises. Quotation {docNo} for {amount} is ready (valid till {validTill}). Please find the PDF attached.',
      },
      purchaseOrder: {
        type: String,
        default:
          'Hello {customer}, please find Purchase Order {docNo} for {amount} from Glam Sugga Enterprises. Expected delivery: {validTill}.',
      },
      bill: {
        type: String,
        default:
          'Hello {customer}, thank you for shopping with Glam Sugga Enterprises. Invoice {docNo} for {amount} is attached.',
      },
    },
  },
  { timestamps: true }
);

settingSchema.statics.get = async function get() {
  return this.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { new: true, upsert: true });
};

module.exports = mongoose.model('Setting', settingSchema);
