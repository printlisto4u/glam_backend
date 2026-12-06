const AuditLog = require('../models/AuditLog');

/** Fire-and-forget audit entry. Never throws into the request flow. */
async function logAudit(req, { actor, action, entity, entityId, summary, before, after, reason }) {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actor: user?._id,
      actorName: user?.name,
      action,
      entity,
      entityId: entityId ? String(entityId) : undefined,
      summary,
      before,
      after,
      reason,
      ip: req?.ip,
      userAgent: req?.headers?.['user-agent'],
    });
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

module.exports = { logAudit };
