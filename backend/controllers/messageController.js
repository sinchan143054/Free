const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification } = require('../services/notificationService');

const ALLOWED_ATTACHMENT_MIME_PREFIXES = [
  'image/',
  'application/pdf',
  'text/plain',
  'application/zip',
  'application/vnd.openxmlformats-officedocument',
];

function validateAttachments(attachments) {
  if (!Array.isArray(attachments)) return [];
  const validated = [];
  for (const att of attachments.slice(0, 5)) {
    if (!att || !att.name || !att.url) continue;
    const url = String(att.url).trim();
    const mime = String(att.mimeType || 'application/octet-stream').toLowerCase();
    const size = Number(att.size) || 0;
    if (size > 10 * 1024 * 1024) {
      throw new AppError(`Attachment "${att.name}" exceeds the 10 MB limit.`, 400);
    }
    const isSafeUrl =
      url.startsWith('https://') || url.startsWith('http://') || url.startsWith('data:image/');
    if (!isSafeUrl) {
      throw new AppError(`Invalid attachment URL for "${att.name}".`, 400);
    }
    const allowedMime = ALLOWED_ATTACHMENT_MIME_PREFIXES.some((p) => mime.startsWith(p));
    if (!allowedMime && mime !== 'application/octet-stream') {
      throw new AppError(`Unsupported file type "${mime}" for "${att.name}".`, 400);
    }
    validated.push({
      name: String(att.name).trim(),
      url,
      mimeType: mime,
      size,
    });
  }
  return validated;
}

const getConversations = asyncHandler(async (req, res) => {
  const { q = '' } = req.query;

  const conversations = await Conversation.find({ participants: req.user._id })
    .populate('participants', 'name email role title companyName profileImage')
    .populate('projectId', 'title status')
    .populate('serviceId', 'title')
    .sort({ lastMessageAt: -1 })
    .lean();

  const convIds = conversations.map((c) => c._id);
  const unreadAgg = convIds.length
    ? await Message.aggregate([
        {
          $match: {
            conversationId: { $in: convIds },
            senderId: { $ne: req.user._id },
            readBy: { $ne: req.user._id },
          },
        },
        { $group: { _id: '$conversationId', count: { $sum: 1 } } },
      ])
    : [];
  const unreadMap = new Map(unreadAgg.map((u) => [u._id.toString(), u.count]));

  const onlineUsersMap = req.app.get('onlineUsers');

  let enriched = conversations.map((c) => {
    const other = (c.participants || []).find(
      (p) => p._id.toString() !== req.user._id.toString()
    );
    const isOnline =
      other && onlineUsersMap ? Boolean(onlineUsersMap.get(other._id.toString())?.size) : false;
    return {
      ...c,
      otherParticipant: other ? { ...other, isOnline } : null,
      unreadCount: unreadMap.get(c._id.toString()) || 0,
    };
  });

  if (q && String(q).trim()) {
    const term = String(q).trim().toLowerCase();
    enriched = enriched.filter(
      (c) =>
        c.otherParticipant?.name?.toLowerCase().includes(term) ||
        c.projectId?.title?.toLowerCase().includes(term) ||
        c.lastMessageText?.toLowerCase().includes(term)
    );
  }

  res.status(200).json({
    success: true,
    conversations: enriched,
  });
});

const startOrGetConversation = asyncHandler(async (req, res) => {
  const { recipientId, projectId = null, serviceId = null } = req.body;

  if (!recipientId) {
    throw new AppError('Recipient user ID is required.', 400);
  }
  if (String(recipientId) === req.user._id.toString()) {
    throw new AppError('You cannot start a conversation with yourself.', 400);
  }

  const recipient = await User.findById(recipientId).select('_id name isSuspended');
  if (!recipient || recipient.isSuspended) {
    throw new AppError('Recipient user not found.', 404);
  }

  const filter = {
    participants: { $all: [req.user._id, recipient._id] },
    projectId: projectId || null,
  };

  let conversation = await Conversation.findOne(filter);
  if (!conversation) {
    conversation = await Conversation.create({
      participants: [req.user._id, recipient._id],
      projectId: projectId || null,
      serviceId: serviceId || null,
    });
  }

  await conversation.populate('participants', 'name email role title companyName profileImage');
  await conversation.populate('projectId', 'title status');

  res.status(200).json({
    success: true,
    conversation,
  });
});

const getMessages = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.conversationId);
  if (!conversation) {
    throw new AppError('Conversation not found.', 404);
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === req.user._id.toString()
  );
  if (!isParticipant) {
    throw new AppError('Access denied: you are not a participant in this conversation.', 403);
  }

  // Mark incoming messages as read
  await Message.updateMany(
    {
      conversationId: conversation._id,
      senderId: { $ne: req.user._id },
      readBy: { $ne: req.user._id },
    },
    { $addToSet: { readBy: req.user._id } }
  );

  const messages = await Message.find({ conversationId: conversation._id })
    .populate('senderId', 'name role profileImage')
    .sort({ createdAt: 1 })
    .limit(200)
    .lean();

  res.status(200).json({
    success: true,
    messages,
  });
});

const sendMessage = asyncHandler(async (req, res) => {
  const { conversationId } = req.params;
  const { text = '', attachments = [] } = req.body;

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new AppError('Conversation not found.', 404);
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === req.user._id.toString()
  );
  if (!isParticipant) {
    throw new AppError('Access denied: you are not a participant in this conversation.', 403);
  }

  const cleanText = String(text || '').trim();
  const validAttachments = validateAttachments(attachments);

  if (!cleanText && validAttachments.length === 0) {
    throw new AppError('Message text or an attachment is required.', 400);
  }

  const message = await Message.create({
    conversationId: conversation._id,
    senderId: req.user._id,
    text: cleanText,
    attachments: validAttachments,
    readBy: [req.user._id],
  });

  await message.populate('senderId', 'name role profileImage');

  conversation.lastMessageText =
    cleanText || `Sent ${validAttachments.length} attachment(s)`;
  conversation.lastMessageAt = new Date();
  conversation.lastSenderId = req.user._id;
  await conversation.save();

  const recipientId = conversation.participants.find(
    (p) => p.toString() !== req.user._id.toString()
  );

  const io = req.app.get('io');
  if (io) {
    io.to(`conversation:${conversation._id}`).emit('message:new', {
      conversationId: conversation._id.toString(),
      message,
    });
    if (recipientId) {
      io.to(`user:${recipientId.toString()}`).emit('notification:message', {
        conversationId: conversation._id.toString(),
        senderName: req.user.name,
        preview: conversation.lastMessageText,
      });
    }
  }

  if (recipientId) {
    await createNotification({
      recipientId,
      title: `New Message from ${req.user.name}`,
      message: conversation.lastMessageText.slice(0, 140),
      type: 'new_message',
      relatedProjectId: conversation.projectId || null,
      link: `/messages?conversationId=${conversation._id}`,
    });
  }

  res.status(201).json({
    success: true,
    message,
  });
});

module.exports = {
  getConversations,
  startOrGetConversation,
  getMessages,
  sendMessage,
};
