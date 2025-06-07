const express = require('express');
const receiptController = require('../controllers/receiptController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

// Standard CRUD routes
router
  .route('/')
  .get(receiptController.getAllReceipts)
  .post(receiptController.createReceipt);

router
  .route('/:id')
  .get(receiptController.getReceipt)
  .patch(receiptController.updateReceipt)
  .delete(receiptController.deleteReceipt);

// Custom routes
router.get('/contractor/:name', receiptController.getReceiptsByContractor);
router.get('/:id/invoices', receiptController.getReceiptWithInvoices);
router.get('/:id/summary', receiptController.getReceiptSummary);
router.post('/generate-excel', receiptController.generateExcel);

module.exports = router;
