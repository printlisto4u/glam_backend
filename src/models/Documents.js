const mongoose = require('mongoose');

/** Shared by Quotation / PurchaseOrder / Bill. All money fields are integer paise. */
const lineItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    group: { type: String, default: '' }, // e.g. "OUT DOOR UNITS" (items with the same consecutive group are grouped in the PDF)
    part: { type: String, default: '' }, // quotation part code, e.g. "A" (supply) / "B" (installation)
    extra: { type: mongoose.Schema.Types.Mixed }, // values of custom table columns
    name: { type: String, required: true },
    sku: String,
    hsn: String,
    description: String,
    qty: { type: Number, required: true, min: 0.01 },
    unit: { type: String, default: 'Nos' },
    rate: { type: Number, required: true, min: 0 }, // paise per unit
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    gstPercent: { type: Number, default: 18, min: 0 },
    taxableValue: { type: Number, default: 0 }, // computed server-side
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
  },
  { _id: false }
);

const totalsSchema = new mongoose.Schema(
  {
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    taxable: { type: Number, default: 0 },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
  },
  { _id: false }
);

const sharedSchema = new mongoose.Schema(
  {
    sharedAt: Date,
    sharedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    sharedByName: String,
  },
  { _id: false }
);

const partySnapshot = {
  name: String,
  contactPerson: String,
  phone: String,
  whatsapp: String,
  email: String,
  gstin: String,
  pan: String,
  address: String,
  state: String,
  stateCode: String,
};

/** Fields shared by all three document types. Everything here is user-editable. */
const commonFields = {
  number: { type: String, required: true, unique: true },
  date: { type: Date, default: Date.now },
  items: { type: [lineItemSchema], validate: (v) => v.length > 0 },
  totals: totalsSchema,
  interState: { type: Boolean, default: false },

  productName: String, // dynamic product / system name used as {product} in texts
  systemType: String, // e.g. "Hot & Cold" or "Cooling Only" -> {systemType}
  brandLogo: { url: String, publicId: String }, // e.g. Fujitsu General logo, shown top-right on the PDF
  parts: { type: [mongoose.Schema.Types.Mixed], default: undefined }, // quotation parts (A, B ...) with editable table columns
  sections: { type: [mongoose.Schema.Types.Mixed], default: undefined }, // ordered, editable PDF blocks (tables, clauses, pages ...)

  subject: String, // "SUBJECT: FULL DUTY - VC5 & J4L SERIES"
  subtitle: String, // line under the title
  introTitle: String, // "EQUIPMENT - VC5 & J4L SERIES - 78 HP"
  introNote: String, // paragraph before the table
  referenceNo: String,
  placeOfSupply: String,
  paymentTerms: String,
  details: [{ label: String, value: String, _id: false }], // custom header-table rows

  billTo: partySnapshot, // optional override of the billing party
  shipTo: { name: String, address: String, contact: String },

  notes: String,
  terms: String,
  shared: sharedSchema,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deletedAt: Date,
};

const quotationSchema = new mongoose.Schema(
  {
    ...commonFields,
    validTill: Date,
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerSnapshot: partySnapshot,
    status: { type: String, enum: ['draft', 'sent', 'accepted', 'rejected', 'expired'], default: 'draft', index: true },
    convertedToBill: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill' },
  },
  { timestamps: true }
);
quotationSchema.index({ date: -1 });

const purchaseOrderSchema = new mongoose.Schema(
  {
    ...commonFields,
    expectedDelivery: Date,
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    supplierSnapshot: partySnapshot,
    status: { type: String, enum: ['draft', 'sent', 'received', 'cancelled'], default: 'draft', index: true },
    receivedAt: Date,
  },
  { timestamps: true }
);
purchaseOrderSchema.index({ date: -1 });

const billSchema = new mongoose.Schema(
  {
    ...commonFields,
    dueDate: Date,
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerSnapshot: partySnapshot,
    quotation: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation' },
    paymentStatus: { type: String, enum: ['unpaid', 'partial', 'paid'], default: 'unpaid', index: true },
    amountPaid: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'finalized', 'cancelled'], default: 'draft', index: true },
    stockReduced: { type: Boolean, default: false },
  },
  { timestamps: true }
);
billSchema.index({ date: -1 });

billSchema.virtual('balanceDue').get(function balanceDue() {
  return Math.max(0, (this.totals?.grandTotal || 0) - (this.amountPaid || 0));
});
billSchema.set('toJSON', { virtuals: true });
billSchema.set('toObject', { virtuals: true });

const paymentSchema = new mongoose.Schema(
  {
    bill: { type: mongoose.Schema.Types.ObjectId, ref: 'Bill', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', index: true },
    amount: { type: Number, required: true, min: 1 }, // paise
    date: { type: Date, default: Date.now },
    method: { type: String, enum: ['cash', 'upi', 'card', 'bank_transfer', 'cheque', 'other'], default: 'cash' },
    reference: String,
    note: String,
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    voidedAt: Date,
  },
  { timestamps: true }
);

module.exports = {
  Quotation: mongoose.model('Quotation', quotationSchema),
  PurchaseOrder: mongoose.model('PurchaseOrder', purchaseOrderSchema),
  Bill: mongoose.model('Bill', billSchema),
  Payment: mongoose.model('Payment', paymentSchema),
};
