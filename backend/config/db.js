const mongoose = require('mongoose');
const config = require('./env');

let memoryServer = null;

function sanitizeUriForLog(uri) {
  try {
    return String(uri).replace(/(mongodb(?:\+srv)?:\/\/)([^@/]+)@/, '$1***:***@');
  } catch {
    return '<redacted-uri>';
  }
}

function diagnoseMongoError(err) {
  const details = [];
  if (err?.name) details.push(`ErrorType=${err.name}`);
  if (err?.message) details.push(`Message=${err.message}`);

  const servers = err?.reason?.servers;
  if (servers && typeof servers.entries === 'function') {
    const serverSummaries = [];
    for (const [host, desc] of servers.entries()) {
      const sType = desc?.type || 'Unknown';
      const sErr = desc?.error?.message || 'no detailed error';
      serverSummaries.push(`${host} [${sType}]: ${sErr}`);
    }
    if (serverSummaries.length) {
      details.push(`ServerDescriptions: ${serverSummaries.join(' | ')}`);
    }
  }

  if (String(err?.message || '').includes('ReplicaSetNoPrimary') || err?.name === 'MongooseServerSelectionError') {
    details.push(
      'DiagnosticHint: TCP/SRV resolved, but no primary replica member was reachable. Check MongoDB Atlas Network Access (allow your current IP), verify the Atlas cluster is active (not paused), and verify database user credentials & URL-encoded password.'
    );
  }

  return details.join('\n');
}

async function connectDB(uriOverride = null) {
  let uri = uriOverride || config.mongoUri;

  if (!uri && config.useMemoryDb) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Started local in-memory MongoDB instance for testing/demo.');
  }

  if (!uri) {
    throw new Error(
      'MONGO_URI is not configured. Create backend/.env from backend/.env.example and set your MongoDB Atlas connection string.'
    );
  }

  if (!uri.startsWith('mongodb+srv://') && !uri.startsWith('mongodb://')) {
    throw new Error('MONGO_URI must start with mongodb+srv:// or mongodb://');
  }

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 10000,
      family: 4,
    });
    console.log('MongoDB Connected Successfully!');
    if (config.nodeEnv === 'development') {
      console.log(`[DB] Connected target: ${sanitizeUriForLog(uri)} (db: ${conn.connection.name})`);
    }
    return conn;
  } catch (err) {
    console.error(`[DB] Connection failed for ${sanitizeUriForLog(uri)}`);
    console.error(diagnoseMongoError(err));
    throw err;
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB, sanitizeUriForLog, diagnoseMongoError };
