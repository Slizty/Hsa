const express = require('express');
const mongoose = require('mongoose');
const errorHandler = require('./controllers/errorHandler');
const contractorRoutes = require('./Routes/contractorRoutes');
const userRoutes = require('./Routes/userRoutes');
const invoiceRoutes = require('./Routes/invoiceRoutes');
const receiptRoutes = require('./Routes/receiptRoutes');
const viewroutes = require('./Routes/viewRoutes');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const morgan = require('morgan');
const path = require('path');

// Create Express app
const app = express();

// Use morgan to log requests
app.use(morgan('dev'));

// Serve static files (HTML, CSS, JS) from the 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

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
app.use('/Hsa', viewroutes);
app.use(errorHandler);

app.listen(9000, () => {
  console.log('Server running on port 9000');
});
