const Receipt = require('../models/receiptModel');
const Contractor = require('../models/contractorModel');
const Invoice = require('../models/invoiceModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const factory = require('./factory');

// Get all receipts
exports.getAllReceipts = factory.getAll(Receipt);

// Get single receipt by ID
exports.getReceipt = factory.getOne(Receipt);

// Delete receipt
exports.deleteReceipt = factory.deleteOne(Receipt);

// Update receipt
exports.updateReceipt = factory.updateOne(Receipt);

// Create a new receipt
exports.createReceipt = catchAsync(async (req, res, next) => {
  // Check if contractor exists
  const contractor = await Contractor.findOne({
    name: req.body.contractorName,
  });
  if (!contractor) {
    return next(
      new AppError(`Contractor "${req.body.contractorName}" not found`, 404)
    );
  }

  // Create receipt - dates will be calculated automatically
  const receipt = await Receipt.create({
    contractorName: req.body.contractorName,
    periodType: req.body.periodType || 'weeks',
    periodCount: req.body.periodCount || 1,
    paidAmount: req.body.paidAmount || 0,
  });

  // Check if any invoices were found
  if (receipt.invoices.length === 0) {
    return res.status(200).json({
      status: 'success',
      message:
        'Receipt created successfully, but no invoices found for this period',
      data: receipt,
    });
  }

  res.status(201).json({
    status: 'success',
    data: receipt,
  });
});

// Get receipts by contractor name
exports.getReceiptsByContractor = catchAsync(async (req, res, next) => {
  const receipts = await Receipt.find({ contractorName: req.params.name });

  res.status(200).json({
    status: 'success',
    results: receipts.length,
    data: receipts,
  });
});

// Get receipt with populated invoices
exports.getReceiptWithInvoices = catchAsync(async (req, res, next) => {
  const receipt = await Receipt.findById(req.params.id).populate('invoices');

  if (!receipt) {
    return next(new AppError('No receipt found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: receipt,
  });
});

// Get receipt with summary details
exports.getReceiptSummary = catchAsync(async (req, res, next) => {
  const receipt = await Receipt.findById(req.params.id).populate('invoices');

  if (!receipt) {
    return next(new AppError('No receipt found with that ID', 404));
  }

  // Get contractor details
  const contractor = await Contractor.findOne({ name: receipt.contractorName });

  const summary = {
    contractor: receipt.contractorName,
    period: receipt.period,
    periodType: receipt.periodType,
    periodCount: receipt.periodCount,
    totalInvoices: receipt.invoices.length,
    totalAmount: receipt.totalAmount,
    paidAmount: receipt.paidAmount,
    outstandingAmount: receipt.totalAmount - receipt.paidAmount,
    contractorDues: contractor ? contractor.dues : 'Unknown',
    invoiceIds: receipt.invoices.map((inv) => inv._id),
  };

  res.status(200).json({
    status: 'success',
    data: summary,
  });
});
