const mongoose = require('mongoose');

const pointSchema = new mongoose.Schema(
  {
    at: { type: Date, required: true }, // server time
    lat: Number,
    lng: Number,
    accuracy: Number,
    distanceFromShowroom: Number, // meters, when geofence enabled
    outsideGeofence: { type: Boolean, default: false },
    locationDenied: { type: Boolean, default: false },
    ip: String,
    device: String,
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema({
  checkIn: { type: pointSchema, required: true },
  checkOut: pointSchema,
});

const editSchema = new mongoose.Schema(
  {
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    byName: String,
    at: { type: Date, default: Date.now },
    reason: { type: String, required: true },
    changes: mongoose.Schema.Types.Mixed,
  },
  { _id: false }
);

const STATUSES = ['present', 'late', 'half_day', 'absent', 'on_leave', 'holiday', 'week_off'];

const attendanceSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD in Asia/Kolkata
    sessions: { type: [sessionSchema], default: [] },
    status: { type: String, enum: STATUSES, required: true },
    lateByMinutes: { type: Number, default: 0 },
    totalMinutes: { type: Number, default: 0 },
    flaggedOutsideLocation: { type: Boolean, default: false },
    leaveRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'LeaveRequest' },
    source: { type: String, enum: ['self', 'admin', 'regularization', 'system'], default: 'self' },
    notes: String,
    edits: { type: [editSchema], default: [] },
  },
  { timestamps: true }
);

// One record per employee per day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: 1, status: 1 });

attendanceSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Attendance', attendanceSchema);
