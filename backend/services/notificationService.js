const Notification = require('../models/Notification');

async function createNotification({
  recipientId,
  title,
  message,
  type = 'system',
  relatedProjectId = null,
  link = '',
}) {
  if (!recipientId) return null;
  const resolvedLink =
    link || (relatedProjectId ? `/projects/${relatedProjectId.toString()}` : '');
  return Notification.create({
    recipientId,
    title,
    message,
    type,
    relatedProjectId,
    link: resolvedLink,
  });
}

module.exports = { createNotification };
