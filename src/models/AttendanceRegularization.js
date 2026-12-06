const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    requestedCheckIn: { type: String }, // HH:mm
    requestedCheckOut: { type: String }, // HH:mm
    reason: { type: String, required: true, maxlength: 500 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    remarks: String,
  },
  { timestamps: true }
);

schema.index({ employee: 1, date: 1 });

module.exports = mongoose.model('AttendanceRegularization', schema);
