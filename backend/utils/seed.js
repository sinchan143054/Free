const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('./seedData');

async function main() {
  try {
    await connectDB();
    await seedDatabase({ clearExisting: false });
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[SEED ERROR]', err.message);
    process.exit(1);
  }
}

main();
