const express = require('express');
const {
  getConversations,
  startOrGetConversation,
  getMessages,
  sendMessage,
} = require('../controllers/messageController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.get('/conversations', getConversations);
router.post('/conversations', startOrGetConversation);
router.get('/conversations/:conversationId', getMessages);
router.post('/conversations/:conversationId', sendMessage);

module.exports = router;
