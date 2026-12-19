const Contractor = require('../models/contractorModel');
const Invoice = require('../models/invoiceModel');
const Receipt = require('../models/receiptModel');

// Recalculate a contractor's dues from the source of truth:
// dues = sum(invoice totalAmount) - sum(receipt paidAmount)
const updateContractorDues = async (contractorName) => {
  const contractor = await Contractor.findOne({ name: contractorName });
  if (!contractor) return null;

  const [invoiceResult, receiptResult] = await Promise.all([
    Invoice.aggregate([
      { $match: { contractorName } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    Receipt.aggregate([
      { $match: { contractorName } },
      { $group: { _id: null, total: { $sum: '$paidAmount' } } },
    ]),
  ]);

  const totalInvoiced = invoiceResult[0]?.total || 0;
  const totalPaid = receiptResult[0]?.total || 0;

  contractor.dues = totalInvoiced - totalPaid;
  await contractor.save();

  return contractor.dues;
};

module.exports = updateContractorDues;
