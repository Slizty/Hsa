const express = require('express');
const invoiceController = require('../controllers/invoiceController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router
  .route('/')
  .get(invoiceController.getAllInvoices)
  .post(invoiceController.createInvoice);

// Lightweight summaries for print modal (must be before /:id)
router.get('/summaries', invoiceController.getInvoiceSummaries);

// Get, update, and delete a specific invoice
router
  .route('/:id')
  .get(invoiceController.getInvoice)
  .patch(invoiceController.updateInvoice)
  .delete(invoiceController.deleteInvoice);

// Update invoice status
router.patch('/:id/status', invoiceController.updateInvoiceStatus);

// Add a new item to an invoice
router.post('/:id/items', invoiceController.addInvoiceItem);

// Remove an item from an invoice
router.delete('/:id/items/:itemId', invoiceController.removeInvoiceItem);

// Update an item in an invoice
router.patch('/:id/items/:itemId', invoiceController.updateInvoiceItem);

// Get invoices for a specific contractor
router.get(
  '/contractor/:contractorName',
  invoiceController.getContractorInvoices
);
// Generate Excel for invoice
router.post('/generate-excel', invoiceController.generateExcel);

module.exports = router;
