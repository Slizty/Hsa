const Invoice = require('../models/invoiceModel');
const Contractor = require('../models/contractorModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const factory = require('./factory');

// Standard CRUD operations using factory functions
exports.getAllInvoices = factory.getAll(Invoice);
exports.getInvoice = factory.getOne(Invoice);
exports.updateInvoice = factory.updateOne(Invoice);
exports.deleteInvoice = catchAsync(async (req, res, next) => {
  const { subtractDues, contractorName, amount } = req.body;

  // First delete the invoice
  const invoice = await Invoice.findByIdAndDelete(req.params.id);

  if (!invoice) {
    return next(new AppError('No invoice found with that ID', 404));
  }

  // If subtractDues is true, update contractor's dues
  if (subtractDues) {
    const contractor = await Contractor.findOne({ name: contractorName });
    if (!contractor) {
      return next(
        new AppError(`Contractor "${contractorName}" not found`, 404)
      );
    }

    // Subtract the amount from contractor's dues
    contractor.dues -= amount;
    await contractor.save();
  }

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

// Custom createInvoice function to handle the relationship with Contractor
exports.createInvoice = catchAsync(async (req, res, next) => {
  const { contractorName, items, site } = req.body;

  // Check if contractor exists
  const contractor = await Contractor.findOne({ name: contractorName });
  if (!contractor) {
    return next(new AppError(`Contractor "${contractorName}" not found`, 404));
  }

  // Create new invoice
  const invoice = new Invoice({ contractorName, site });

  // Add each item to the invoice
  if (items && Array.isArray(items)) {
    for (const item of items) {
      try {
        await invoice.addItem(item.equipmentName, item.amount);
      } catch (error) {
        return next(new AppError(error.message, 400));
      }
    }
  }

  // Save the invoice
  await invoice.save();

  // Update contractor's dues
  contractor.dues += invoice.totalAmount;
  await contractor.save();

  res.status(201).json({
    status: 'success',
    data: invoice,
  });
});

// Add a new item to an existing invoice
exports.addInvoiceItem = catchAsync(async (req, res, next) => {
  const { equipmentName, amount } = req.body;

  if (!equipmentName || !amount) {
    return next(new AppError('Please provide equipmentName and amount', 400));
  }

  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) {
    return next(new AppError('No invoice found with that ID', 404));
  }

  try {
    await invoice.addItem(equipmentName, amount);
    await invoice.save();

    res.status(200).json({
      status: 'success',
      data: invoice,
    });
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
});

// Remove an item from an existing invoice
exports.removeInvoiceItem = catchAsync(async (req, res, next) => {
  const { itemId } = req.params;
  const { subtractDues, contractorName, amount } = req.body;

  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) {
    return next(new AppError('No invoice found with that ID', 404));
  }

  // Find the item index
  const itemIndex = invoice.items.findIndex(
    (item) => item._id.toString() === itemId
  );

  if (itemIndex === -1) {
    return next(
      new AppError('No item found with that ID in this invoice', 404)
    );
  }

  // Remove the item
  invoice.items.splice(itemIndex, 1);

  // Recalculate total
  invoice.totalAmount = invoice.items.reduce(
    (total, item) => total + item.totalPrice,
    0
  );

  // If subtractDues is true, update contractor's dues
  if (subtractDues) {
    const contractor = await Contractor.findOne({ name: contractorName });
    if (!contractor) {
      return next(
        new AppError(`Contractor "${contractorName}" not found`, 404)
      );
    }

    // Subtract the amount from contractor's dues
    contractor.dues -= amount;
    await contractor.save();
  }

  await invoice.save();

  res.status(200).json({
    status: 'success',
    data: invoice,
  });
});

// Update invoice status
exports.updateInvoiceStatus = catchAsync(async (req, res, next) => {
  const { status } = req.body;

  if (!status || !['pending', 'paid', 'cancelled'].includes(status)) {
    return next(
      new AppError(
        'Please provide a valid status (pending, paid, cancelled)',
        400
      )
    );
  }

  const invoice = await Invoice.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true, runValidators: true }
  );

  if (!invoice) {
    return next(new AppError('No invoice found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: invoice,
  });
});

// Get invoices for a specific contractor
exports.getContractorInvoices = catchAsync(async (req, res, next) => {
  const { contractorName } = req.params;

  const invoices = await Invoice.find({ contractorName });

  res.status(200).json({
    status: 'success',
    results: invoices.length,
    data: invoices,
  });
});
