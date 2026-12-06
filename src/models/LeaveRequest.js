const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leaveType: { type: mongoose.Schema.Types.ObjectId, ref: 'LeaveType', required: true },
    fromDate: { type: String, required: true }, // YYYY-MM-DD
    toDate: { type: String, required: true },
    halfDaySession: { type: String, enum: ['first', 'second'] },
    days: { type: Number, required: true, min: 0.5 },
    reason: { type: String, required: true, maxlength: 500 },
    attachment: { url: String, publicId: String },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    remarks: String,
    cancelledAt: Date,
    balanceYear: Number,
  },
  { timestamps: true }
);

schema.index({ employee: 1, fromDate: 1, toDate: 1 });
schema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('LeaveRequest', schema);
