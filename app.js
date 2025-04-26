const express = require('express');
const mongoose = require('mongoose');
const errorHandler = require('./controllers/errorHandler');
const contractorRoutes = require('./Routes/contractorRoutes');
const userRoutes = require('./Routes/userRoutes');
const invoiceRoutes = require('./Routes/invoiceRoutes');
const receiptRoutes = require('./Routes/receiptRoutes');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');

const app = express();

// Load environment variables from config.env
dotenv.config({ path: './config.env' });

mongoose.connect('mongodb://localhost:27017/Hsa');

const db = mongoose.connection;

db.on('error', (err) => {
  console.error(err);
});

db.once('open', () => {
  console.log('Connected to Hsa database');
});

app.use(express.json()); // Middleware to parse JSON bodies
app.use(cookieParser());

app.use('/Hsa/contractors', contractorRoutes);
app.use('/Hsa/users', userRoutes);
app.use('/Hsa/invoices', invoiceRoutes);
app.use('/Hsa/receipts', receiptRoutes);
app.use(errorHandler);

app.listen(9000, () => {
  console.log('Server running on port 9000');
});
