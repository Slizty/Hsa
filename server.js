const mongoose = require('mongoose');
const dotenv = require('dotenv');
const app = require('./app');

// Load environment variables from config.env
dotenv.config({ path: './config.env' });

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/Hsa');

const db = mongoose.connection;

db.on('error', (err) => {
  console.error(err);
});

db.once('open', () => {
  console.log('Connected to Hsa database');
});

// Start server
const port = 9000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
