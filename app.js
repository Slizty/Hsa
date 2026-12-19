const express = require('express');
const errorHandler = require('./controllers/errorHandler');
const contractorRoutes = require('./Routes/contractorRoutes');
const userRoutes = require('./Routes/userRoutes');
const invoiceRoutes = require('./Routes/invoiceRoutes');
const receiptRoutes = require('./Routes/receiptRoutes');
const locationRoutes = require('./Routes/locationRoutes');
const viewroutes = require('./Routes/viewRoutes');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');

// Create Express app
const app = express();

// Use morgan to log requests
//app.use(morgan('dev'));

// Serve static files (HTML, CSS, JS) from the 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

// Bundle Font Awesome locally (no external CDN needed)
app.use(
  '/vendor/font-awesome',
  express.static(
    path.join(__dirname, 'node_modules', '@fortawesome', 'fontawesome-free')
  )
);

// Set up view engine
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.json()); // Parse JSON bodies
app.use(cookieParser());

// Handle OPTIONS requests before authentication
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Authorization'
  );

  // Handle OPTIONS requests immediately - don't continue to auth middleware
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }

  next();
});

// Add this middleware before your routes
app.use((req, res, next) => {
  const userAgent = req.get('User-Agent');

  // Only allow requests from Electron
  if (!userAgent || !userAgent.includes('Electron')) {
    return res.status(403).send('Access denied - Application only');
  }

  next();
});

// Wrapper for api routes
const apiRouteWrapper = (router) => {
  return (req, res, next) => {
    // Block other browser requests
    if (req.headers.accept?.includes('text/html')) {
      return res.redirect('/Hsa/contractor');
    }
    router(req, res, next);
  };
};

// Then use it like this:
app.use('/Hsa/contractors', apiRouteWrapper(contractorRoutes));
app.use('/Hsa/users', apiRouteWrapper(userRoutes));
app.use('/Hsa/invoices', apiRouteWrapper(invoiceRoutes));
app.use('/Hsa/receipts', apiRouteWrapper(receiptRoutes));
app.use('/Hsa/locations', apiRouteWrapper(locationRoutes));
app.use('/Hsa', viewroutes);

// CATCH-ALL ROUTE - Using regex
app.use(/.*/, (req, res, next) => {
  // Check if this is a browser request asking for HTML
  const acceptHeader = req.headers.accept;

  if (acceptHeader && acceptHeader.includes('text/html')) {
    // Browser request to invalid URL or direct API access
    return res.redirect('/Hsa/contractor');
  }

  // For non-browser requests (API calls), continue to error handler
  const err = new Error(`Can't find ${req.originalUrl} on this server!`);
  err.status = 404;
  next(err);
});

// Error handling
app.use(errorHandler);

module.exports = app;
