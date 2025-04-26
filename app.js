const express = require('express');
const mongoose = require('mongoose');
const errorHandler = require('./controllers/errorHandler');
const contractorRoutes = require('./Routes/contractorRoutes');
const userRoutes = require('./Routes/userRoutes');
const invoiceRoutes = require('./Routes/invoiceRoutes');

const app = express();

mongoose.connect('mongodb://localhost:27017/Hsa');

const db = mongoose.connection;

db.on('error', (err) => {
  console.error(err);
});

db.once('open', () => {
  console.log('Connected to Hsa database');
});

app.use(express.json()); // Middleware to parse JSON bodies

app.use('/Hsa/contractors', contractorRoutes);
app.use('/Hsa/users', userRoutes);
app.use('/Hsa/invoices', invoiceRoutes);

app.use(errorHandler);

app.listen(9000, () => {
  console.log('Server running on port 9000');
});
