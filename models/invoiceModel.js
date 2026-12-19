const mongoose = require('mongoose');
const Counter = require('./counterModel');

const invoiceSchema = new mongoose.Schema({
  contractorName: {
    type: String,
    required: true,
    ref: 'Contractor',
  },
  site: {
    type: String,
    required: true,
    default: ' ',
  },
  invoiceNumber: {
    type: Number,
    required: true,
  },
  date: {
    type: Date,
    default: Date.now,
  },
  items: [
    {
      equipmentId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
      },
      equipmentName: {
        type: String,
        required: true,
      },
      equipmentType: {
        type: String,
        enum: ['equipment', 'resource'],
        required: true,
      },
      amount: {
        type: Number,
        required: true,
        min: 0.01,
      },
      unitPrice: {
        type: Number,
        required: true,
      },
      totalPrice: {
        type: Number,
        required: true,
      },
    },
  ],
  totalAmount: {
    type: Number,
    default: 0,
  },
  status: {
    type: String,
    enum: ['pending', 'paid', 'cancelled'],
    default: 'pending',
  },
});

// Create indexes for better query performance
invoiceSchema.index({ date: -1 }); // For sorting by date (newest first)
invoiceSchema.index(
  { contractorName: 1, site: 1, invoiceNumber: 1 },
  { unique: true }
); // Sequential numbers per contractor-site, prevents duplicates
invoiceSchema.index({ status: 1 }); // For filtering by status
invoiceSchema.index({ contractorName: 1, date: -1 }); // For contractor queries sorted by date

// Static method to get next invoice number for a contractor+site combination
invoiceSchema.statics.getNextInvoiceNumber = async function (
  contractorName,
  site
) {
  const key = `${contractorName}::${site}`;

  // Seed the counter from existing data (handles legacy invoices)
  const latestInvoice = await this.findOne(
    { contractorName, site },
    { invoiceNumber: 1 },
    { sort: { invoiceNumber: -1 } }
  ).lean();
  const maxExisting = latestInvoice ? latestInvoice.invoiceNumber : 0;

  try {
    await Counter.updateOne(
      { _id: key },
      { $max: { seq: maxExisting } },
      { upsert: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
  }

  // Atomic increment guarantees unique numbers under concurrent requests
  const counter = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { new: true }
  );

  return counter.seq;
};

// Middleware to fetch contractor data and validate items before saving
invoiceSchema.pre('save', async function (next) {
  try {
    // Use cached contractor if provided by controller, otherwise fetch
    let contractor = this._contractor;
    if (!contractor) {
      const Contractor = mongoose.model('Contractor');
      contractor = await Contractor.findOne({ name: this.contractorName });
    }

    if (!contractor) {
      return next(new Error(`Contractor "${this.contractorName}" not found`));
    }

    // Reset the total amount
    this.totalAmount = 0;

    // Validate and process each item
    for (const item of this.items) {
      // Find the equipment in contractor's equipment array
      const equipment = contractor.equipment.find(
        (eq) =>
          eq._id.toString() === item.equipmentId.toString() ||
          eq.name === item.equipmentName
      );

      if (!equipment) {
        return next(
          new Error(
            `Equipment "${item.equipmentName}" not found for contractor "${this.contractorName}"`
          )
        );
      }

      // Set the equipment type and price based on contractor's equipment
      item.equipmentType = equipment.type;

      // Set the unit price based on equipment type
      if (equipment.type === 'equipment') {
        item.unitPrice = equipment.daily;
      } else {
        item.unitPrice = equipment.price;
      }

      // Calculate the total price for this item
      item.totalPrice = item.unitPrice * item.amount;

      // Add to the invoice total
      this.totalAmount += item.totalPrice;
    }

    next();
  } catch (error) {
    next(error);
  }
});

invoiceSchema.virtual('التاريخ').get(function () {
  const date = this.date;
  const days = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  const dayOfWeek = days[date.getDay()];

  // Format date as DD/MM/YYYY
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();

  return `${dayOfWeek} ${day}/${month}/${year}`;
});

// Make sure virtuals are included when converting to JSON
invoiceSchema.set('toJSON', { virtuals: true });
invoiceSchema.set('toObject', { virtuals: true });

// Method to add an item to the invoice
invoiceSchema.methods.addItem = async function (equipmentName, amount, contractorDoc) {
  try {
    // Use provided contractor or fetch from DB
    let contractor = contractorDoc;
    if (!contractor) {
      const Contractor = mongoose.model('Contractor');
      contractor = await Contractor.findOne({ name: this.contractorName });
    }

    if (!contractor) {
      throw new Error(`Contractor "${this.contractorName}" not found`);
    }

    const equipment = contractor.equipment.find(
      (eq) => eq.name === equipmentName
    );

    if (!equipment) {
      throw new Error(
        `Equipment "${equipmentName}" not found for contractor "${this.contractorName}"`
      );
    }

    const unitPrice =
      equipment.type === 'equipment' ? equipment.daily : equipment.price;

    this.items.push({
      equipmentId: equipment._id,
      equipmentName: equipment.name,
      equipmentType: equipment.type,
      amount: amount,
      unitPrice: unitPrice,
      totalPrice: unitPrice * amount,
    });

    // Recalculate total
    this.totalAmount = this.items.reduce(
      (total, item) => total + item.totalPrice,
      0
    );

    return this;
  } catch (error) {
    throw error;
  }
};

module.exports = mongoose.model('Invoice', invoiceSchema);
