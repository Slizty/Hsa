const express = require('express');
const errorHandler = require('./controllers/errorHandler');
const contractorRoutes = require('./Routes/contractorRoutes');
const userRoutes = require('./Routes/userRoutes');
const invoiceRoutes = require('./Routes/invoiceRoutes');
const receiptRoutes = require('./Routes/receiptRoutes');
const viewroutes = require('./Routes/viewRoutes');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');

// Create Express app
const app = express();

// Use morgan to log requests
app.use(morgan('dev'));

// Serve static files (HTML, CSS, JS) from the 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// Set up view engine
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.json()); // Parse JSON bodies
app.use(cookieParser());

// Routes
app.use('/Hsa/contractors', contractorRoutes);
app.use('/Hsa/users', userRoutes);
app.use('/Hsa/invoices', invoiceRoutes);
app.use('/Hsa/receipts', receiptRoutes);
app.use('/Hsa', viewroutes);

// Error handling
app.use(errorHandler);

module.exports = app;
