const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true }, // CL, SL, PL, UL, HD
    annualQuota: { type: Number, default: 0, min: 0 }, // days; fractions allowed (0.5)
    isPaid: { type: Boolean, default: true },
    isHalfDay: { type: Boolean, default: false },
    carryForward: { type: Boolean, default: false },
    requiresAttachment: { type: Boolean, default: false },
    maxConsecutiveDays: Number,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LeaveType', schema);
