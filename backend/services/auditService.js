const AuditLog = require('../models/AuditLog');

async function logAudit({
  actorId = null,
  actorRole = 'system',
  action,
  entityType = '',
  entityId = '',
  details = '',
}) {
  try {
    await AuditLog.create({
      actorId,
      actorRole,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      details,
    });
  } catch (err) {
    console.warn('[AUDIT] Failed to write audit log:', err.message);
  }
}

module.exports = { logAudit };
