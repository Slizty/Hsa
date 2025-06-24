const mongoose = require('mongoose');
const dotenv = require('dotenv');
const app = require('./app');
const createDefaultAdmin = require('./utils/createAdmin');

// Load environment variables from config.env
dotenv.config({ path: './config.env' });

process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'stride-darius-jungle-is-broken-as-fuck';
process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || '8h';
process.env.JWT_COOKIE_EXPIRES_IN = process.env.JWT_COOKIE_EXPIRES_IN || '8';

// Connect to MongoDB
mongoose.connect(
  'mongodb+srv://handsya20:ZgTwmUCLp3AF2YUk@handsyacluster.y2gmvgi.mongodb.net/HSA?retryWrites=true&w=majority&appName=HandsyaCluster'
);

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
