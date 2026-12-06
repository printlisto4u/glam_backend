const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    leaveType: { type: mongoose.Schema.Types.ObjectId, ref: 'LeaveType', required: true },
    year: { type: Number, required: true }, // leave-year start (e.g. 2026 for Apr 2026 - Mar 2027)
    opening: { type: Number, default: 0 }, // admin-defined opening balance
    allocated: { type: Number, default: 0 }, // yearly quota
    used: { type: Number, default: 0 },
    pending: { type: Number, default: 0 }, // reserved by pending requests
  },
  { timestamps: true }
);

schema.index({ employee: 1, leaveType: 1, year: 1 }, { unique: true });

schema.virtual('available').get(function available() {
  return this.opening + this.allocated - this.used - this.pending;
});

schema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('LeaveBalance', schema);
