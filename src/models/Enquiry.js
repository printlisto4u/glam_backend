const mongoose = require('mongoose');

const enquirySchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, lowercase: true, trim: true },
    city: String,
    enquiryType: { type: String, enum: ['Home', 'Hotel', 'Restaurant', 'Office', 'Dealer'], default: 'Home' },
    productInterest: String,
    budgetRange: String,
    message: String,
    source: { type: String, default: 'website' },
    status: { type: String, enum: ['new', 'contacted', 'closed'], default: 'new', index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    notes: [
      {
        text: String,
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byName: String,
        at: { type: Date, default: Date.now },
      },
    ],
    ip: String,
    deletedAt: Date,
  },
  { timestamps: true }
);

enquirySchema.index({ createdAt: -1 });
enquirySchema.index({ fullName: 'text', phone: 'text', email: 'text', productInterest: 'text' });

module.exports = mongoose.model('Enquiry', enquirySchema);
