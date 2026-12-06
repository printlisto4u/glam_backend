const mongoose = require('mongoose');

const img = { url: String, publicId: String };

const bannerSchema = new mongoose.Schema(
  {
    heading: { type: String, required: true },
    subheading: String,
    image: img,
    mobileImage: img,
    ctaLabel: String,
    ctaLink: String,
    secondaryCtaLabel: String,
    secondaryCtaLink: String,
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

/** Free-form CMS blocks keyed by section (home.intro, about, contact, faqs, social, hours, seo.<page>, ...). */
const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    title: String,
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const testimonialSchema = new mongoose.Schema(
  {
    author: { type: String, required: true },
    role: String,
    project: String,
    quote: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    photo: img,
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, unique: true, sparse: true, lowercase: true },
    category: { type: String, enum: ['Residential', 'Hotels', 'Restaurants', 'Offices'], required: true, index: true },
    location: String,
    year: String,
    fixturesUsed: String,
    description: String,
    images: [{ url: String, publicId: String, alt: String }],
    aspect: { type: String, enum: ['tall', 'wide', 'square'], default: 'wide' },
    order: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = {
  Banner: mongoose.model('Banner', bannerSchema),
  SiteContent: mongoose.model('SiteContent', siteContentSchema),
  Testimonial: mongoose.model('Testimonial', testimonialSchema),
  Project: mongoose.model('Project', projectSchema),
};
