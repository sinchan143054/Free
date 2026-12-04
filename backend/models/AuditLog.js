const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String, default: 'system' },
    action: { type: String, required: true, trim: true, maxlength: 120 },
    entityType: { type: String, default: '', trim: true, maxlength: 60 },
    entityId: { type: String, default: '', trim: true, maxlength: 80 },
    details: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorId: 1, action: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
