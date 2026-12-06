const mongoose = require('mongoose');

const AuditLog = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    actorName: String,
    action: { type: String, required: true, index: true }, // e.g. auth.login, attendance.edit
    entity: { type: String, index: true }, // model name
    entityId: { type: String, index: true },
    summary: String,
    before: mongoose.Schema.Types.Mixed,
    after: mongoose.Schema.Types.Mixed,
    reason: String,
    ip: String,
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AuditLog.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', AuditLog);
