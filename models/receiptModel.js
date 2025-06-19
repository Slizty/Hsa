const mongoose = require('mongoose');

const receiptSchema = new mongoose.Schema({
  contractorName: {
    type: String,
    required: true,
    ref: 'Contractor',
  },
  startDate: {
    type: Date,
    required: true,
  },
  endDate: {
    type: Date,
    required: true,
  },
  invoices: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
    },
  ],
  paidAmount: {
    type: Number,
    min: 0,
    default: 0,
  },
  totalAmount: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Validate that endDate is after startDate
receiptSchema.pre('validate', function (next) {
  if (this.startDate && this.endDate && this.startDate >= this.endDate) {
    return next(new Error('End date must be after start date'));
  }
  next();
});

// Middleware to fetch invoices and calculate total
receiptSchema.pre('save', async function (next) {
  try {
    // Find the contractor
    const Contractor = mongoose.model('Contractor');
    const contractor = await Contractor.findOne({ name: this.contractorName });

    if (!contractor) {
      return next(new Error(`Contractor "${this.contractorName}" not found`));
    }

    // Set end date to end of day (23:59:59.999)
    const endOfDay = new Date(this.endDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Find all invoices for this contractor within the date range
    const Invoice = mongoose.model('Invoice');
    const invoices = await Invoice.find({
      contractorName: this.contractorName,
      date: {
        $gte: this.startDate,
        $lte: endOfDay,
      },
    });

    // Set the invoices array
    this.invoices = invoices.map((invoice) => invoice._id);

    // Calculate total amount from invoices
    this.totalAmount = invoices.reduce(
      (total, invoice) => total + invoice.totalAmount,
      0
    );

    // Only adjust dues if this is a new document (not an update)
    if (this.isNew && this.paidAmount > 0) {
      // Subtract paid amount from contractor's dues
      contractor.dues -= this.paidAmount;
      await contractor.save();
    }

    next();
  } catch (error) {
    next(error);
  }
});

// Create a virtual for formatted date range
receiptSchema.virtual('period').get(function () {
  const formatDate = (date) => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  return `${formatDate(this.startDate)} - ${formatDate(this.endDate)}`;
});

// Format dates for JSON output
receiptSchema.virtual('formattedStartDate').get(function () {
  const day = this.startDate.getDate().toString().padStart(2, '0');
  const month = (this.startDate.getMonth() + 1).toString().padStart(2, '0');
  const year = this.startDate.getFullYear();
  return `${day}/${month}/${year}`;
});

receiptSchema.virtual('formattedEndDate').get(function () {
  const day = this.endDate.getDate().toString().padStart(2, '0');
  const month = (this.endDate.getMonth() + 1).toString().padStart(2, '0');
  const year = this.endDate.getFullYear();
  return `${day}/${month}/${year}`;
});

// Add method to fetch invoice details
receiptSchema.methods.getInvoiceDetails = async function () {
  await this.populate('invoices');
  return this.invoices;
};

// Make sure virtuals are included when converting to JSON
receiptSchema.set('toJSON', { virtuals: true });
receiptSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Receipt', receiptSchema);
