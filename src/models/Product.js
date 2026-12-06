const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema(
  { url: { type: String, required: true }, publicId: { type: String, required: true }, alt: String, order: { type: Number, default: 0 } },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: String,
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    tagline: String,
    description: String,
    image: { url: String, publicId: String },
    order: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    seo: { title: String, description: String },
  },
  { timestamps: true }
);

const specSchema = new mongoose.Schema({ label: String, value: String }, { _id: false });

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    shortDescription: String,
    description: String,
    badge: String,
    brand: String,
    unit: { type: String, default: 'Nos' },
    showOnWebsite: { type: Boolean, default: true, index: true },

    // Money stored as integer paise
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, min: 0 },
    priceLabel: String, // optional display text e.g. "from"
    gstPercent: { type: Number, default: 18 },
    hsn: String,

    stock: { type: Number, default: 0 },
    lowStockThreshold: { type: Number, default: 3 },

    images: { type: [imageSchema], default: [] }, // first = cover (after sort by order)
    specs: { type: [specSchema], default: [] },
    finishes: [String],
    sizes: [String],
    applications: [String],

    isFeatured: { type: Boolean, default: false, index: true },
    isSignature: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    deletedAt: Date,
    seo: { title: String, description: String, keywords: [String] },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', shortDescription: 'text', sku: 'text' });
productSchema.index({ category: 1, isActive: 1, price: 1 });
productSchema.virtual('isLowStock').get(function isLowStock() {
  return this.stock <= this.lowStockThreshold;
});
productSchema.set('toJSON', { virtuals: true });

const Category = mongoose.model('Category', categorySchema);
const Product = mongoose.model('Product', productSchema);

module.exports = { Category, Product };
