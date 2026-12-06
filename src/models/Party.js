const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  { line1: String, line2: String, city: String, state: String, stateCode: String, pincode: String },
  { _id: false }
);

const partyFields = {
  name: { type: String, required: true, trim: true },
  contactPerson: String,
  phone: { type: String, trim: true, index: true },
  whatsapp: String, // with country code, used for wa.me links
  email: { type: String, lowercase: true, trim: true },
  gstin: { type: String, uppercase: true, trim: true },
  pan: { type: String, uppercase: true, trim: true },
  address: addressSchema,
  notes: String,
  isActive: { type: Boolean, default: true },
  deletedAt: Date,
};

const customerSchema = new mongoose.Schema(partyFields, { timestamps: true });
customerSchema.index({ name: 'text', phone: 'text', email: 'text' });

const supplierSchema = new mongoose.Schema(partyFields, { timestamps: true });
supplierSchema.index({ name: 'text', phone: 'text', email: 'text' });

module.exports = {
  Customer: mongoose.model('Customer', customerSchema),
  Supplier: mongoose.model('Supplier', supplierSchema),
};
