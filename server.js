const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const app = require('./app');
const createDefaultAdmin = require('./utils/createAdmin');

// Load environment variables from config.env (relative to this file, works in packaged app)
dotenv.config({ path: path.join(__dirname, 'config.env') });

// Validate required environment variables
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not defined in config.env');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('FATAL: DATABASE_URL is not defined in config.env');
  process.exit(1);
}

process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || '8h';
process.env.JWT_COOKIE_EXPIRES_IN = process.env.JWT_COOKIE_EXPIRES_IN || '8';

// Connect to MongoDB
mongoose.connect(process.env.DATABASE_URL);

const db = mongoose.connection;

db.on('error', (err) => {
  console.error(err);
});

db.once('open', () => {
  console.log('Connected to Hsa database');
  createDefaultAdmin();
});
// Start server
const port = 9000;

// Use this to prevent "port already in use" errors:
const server = app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});

// Handle errors
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`Port ${port} is already in use`);
  } else {
    console.error('Server error:', err);
  }
});

module.exports = server;
