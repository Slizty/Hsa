const mongoose = require('mongoose');
const dotenv = require('dotenv');
const app = require('./app');
const createDefaultAdmin = require('./utils/createAdmin');

// Load environment variables from config.env
dotenv.config({ path: './config.env' });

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
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
