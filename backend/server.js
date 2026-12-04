const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const config = require('./config/env');
const { connectDB } = require('./config/db');
const { verifyToken } = require('./utils/jwt');
const Conversation = require('./models/Conversation');
const { seedDatabaseIfEmpty } = require('./utils/seedData');
const { ensureDefaultCategories } = require('./controllers/categoryController');

async function startServer() {
  try {
    if (
      config.nodeEnv === 'production' &&
      (!config.jwtSecret || config.jwtSecret.includes('change_me'))
    ) {
      throw new Error('JWT_SECRET must be set to a strong secret in production.');
    }

    await connectDB();
    await ensureDefaultCategories();

    if (process.env.SEED_IF_EMPTY === 'true') {
      await seedDatabaseIfEmpty();
    }

    const server = http.createServer(app);

    const io = new Server(server, {
      cors: {
        origin: config.allowedOrigins,
        credentials: true,
        methods: ['GET', 'POST'],
      },
    });

    const onlineUsers = new Map();
    app.set('io', io);
    app.set('onlineUsers', onlineUsers);

    io.use((socket, next) => {
      try {
        const token =
          socket.handshake.auth?.token ||
          (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
        if (!token) {
          return next(new Error('Authentication token required'));
        }
        const decoded = verifyToken(token);
        socket.userId = decoded.id;
        socket.userRole = decoded.role;
        return next();
      } catch {
        return next(new Error('Invalid authentication token'));
      }
    });

    io.on('connection', (socket) => {
      const uid = socket.userId;
      if (!onlineUsers.has(uid)) {
        onlineUsers.set(uid, new Set());
      }
      onlineUsers.get(uid).add(socket.id);
      socket.join(`user:${uid}`);
      io.emit('presence:update', { userId: uid, online: true });

      socket.on('conversation:join', async (conversationId) => {
        try {
          const conv = await Conversation.findById(conversationId).select('participants').lean();
          if (conv && conv.participants.some((p) => p.toString() === uid)) {
            socket.join(`conversation:${conversationId}`);
          }
        } catch {
          // Ignore invalid conversation id
        }
      });

      socket.on('conversation:leave', (conversationId) => {
        socket.leave(`conversation:${conversationId}`);
      });

      socket.on('disconnect', () => {
        const set = onlineUsers.get(uid);
        if (set) {
          set.delete(socket.id);
          if (set.size === 0) {
            onlineUsers.delete(uid);
            io.emit('presence:update', { userId: uid, online: false });
          }
        }
      });
    });

    server.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
    });
  } catch (err) {
    console.error('[SERVER] Failed to start:', err.message);
    process.exit(1);
  }
}

startServer();
