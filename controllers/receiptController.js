const Receipt = require('../models/receiptModel');
const Contractor = require('../models/contractorModel');
const Invoice = require('../models/invoiceModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const factory = require('./factory');
const updateContractorDues = require('../utils/updateContractorDues');
const ExcelJS = require('exceljs');

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Get all receipts with pagination
exports.getAllReceipts = catchAsync(async (req, res, next) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;

  const filter = {};
  if (req.query.search) {
    filter.contractorName = {
      $regex: escapeRegex(req.query.search),
      $options: 'i',
    };
  }

  const totalReceipts = await Receipt.countDocuments(filter);
  const totalPages = Math.max(Math.ceil(totalReceipts / limit), 1);
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const skip = (safePage - 1) * limit;

  const receipts = await Receipt.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  res.status(200).json({
    status: 'success',
    results: receipts.length,
    totalResults: totalReceipts,
    page: safePage,
    totalPages,
    data: receipts,
  });
});

// Get single receipt by ID
exports.getReceipt = factory.getOne(Receipt);

// Delete receipt and recalculate contractor dues
exports.deleteReceipt = catchAsync(async (req, res, next) => {
  const receipt = await Receipt.findByIdAndDelete(req.params.id);

  if (!receipt) {
    return next(new AppError('No receipt found with that ID', 404));
  }

  await updateContractorDues(receipt.contractorName);

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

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

  // Validate date inputs
  if (!req.body.startDate || !req.body.endDate) {
    return next(new AppError('Start date and end date are required', 400));
  }

  const startDate = new Date(req.body.startDate);
  const endDate = new Date(req.body.endDate);

  if (startDate >= endDate) {
    return next(new AppError('End date must be after start date', 400));
  }

  // Create receipt with manual date range
  const receipt = await Receipt.create({
    contractorName: req.body.contractorName,
    startDate: startDate,
    endDate: endDate,
    paidAmount: req.body.paidAmount || 0,
  });

  // Recalculate contractor's dues from source of truth
  await updateContractorDues(req.body.contractorName);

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

// Update receipt (loads and saves so invoice linkage/totals recalculate)
exports.updateReceipt = catchAsync(async (req, res, next) => {
  const receipt = await Receipt.findById(req.params.id);
  if (!receipt) {
    return next(new AppError('No receipt found with that ID', 404));
  }

  const oldContractorName = receipt.contractorName;
  const allowedFields = [
    'contractorName',
    'startDate',
    'endDate',
    'paidAmount',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      receipt[field] = req.body[field];
    }
  }

  await receipt.save();

  // Recalculate dues for the affected contractor(s)
  await updateContractorDues(oldContractorName);
  if (receipt.contractorName !== oldContractorName) {
    await updateContractorDues(receipt.contractorName);
  }

  res.status(200).json({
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
    startDate: receipt.formattedStartDate,
    endDate: receipt.formattedEndDate,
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

// Function to convert English numbers to Arabic-Indic numerals
const toArabicNumerals = (num) => {
  const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return num
    .toString()
    .replace(/[0-9]/g, (match) => arabicNumerals[parseInt(match)]);
};

exports.generateExcel = catchAsync(async (req, res, next) => {
  const { data } = req.body;

  if (!data || !Array.isArray(data)) {
    return next(new AppError('Invalid data provided', 400));
  }

  // Create a new workbook and worksheet
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Contractors Report');

  // Add title row
  worksheet.mergeCells('A1:F1');
  const titleCell = worksheet.getCell('A1');
  titleCell.value = 'تقرير الالتزامات';
  titleCell.font = { size: 16, bold: true, color: { argb: '2F5597' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'E8F1FF' },
  };
  worksheet.getRow(1).height = 35;

  // Add date row
  worksheet.mergeCells('A2:F2');
  const dateCell = worksheet.getCell('A2');
  dateCell.value = `Generated on: ${new Date().toLocaleDateString('en-GB')}`;
  dateCell.font = { size: 10, italic: true };
  dateCell.alignment = { horizontal: 'center', vertical: 'middle' };
  worksheet.getRow(2).height = 20;

  // Define column headers and setup
  const headers = [
    'المورد/المقاول',
    'حساب سابق',
    'حجم العمل الحالي',
    'الدفعة',
    'المتبقي',
    'ملاحظات',
  ];

  // Add headers starting from row 4
  const headerRow = worksheet.getRow(4);
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = header;
    cell.font = { bold: true, color: { argb: 'FFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '4472C4' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin', color: { argb: '000000' } },
      left: { style: 'thin', color: { argb: '000000' } },
      bottom: { style: 'thin', color: { argb: '000000' } },
      right: { style: 'thin', color: { argb: '000000' } },
    };
  });
  headerRow.height = 25;

  // Set column widths
  worksheet.columns = [
    { width: 25 }, // Contractor
    { width: 15 }, // Dues
    { width: 15 }, // Receipt
    { width: 15 }, // Paid
    { width: 15 }, // New Dues
    { width: 30 }, // Notes
  ];

  // Add data rows starting from row 5
  let totalDues = 0;
  let totalReceipts = 0;

  data.forEach((item, index) => {
    const rowIndex = index + 5;
    const row = worksheet.getRow(rowIndex);

    // Set values
    row.getCell(1).value = item.contractor;
    row.getCell(2).value = toArabicNumerals(item.dues.toFixed(2));
    row.getCell(3).value = toArabicNumerals(item.receipt.toFixed(2));
    row.getCell(4).value = item.paid || '';
    row.getCell(5).value = item.newDues || '';
    row.getCell(6).value = item.notes || '';

    // Calculate totals
    totalDues += item.dues || 0;
    totalReceipts += item.receipt || 0;

    // Style data rows
    // Style data rows - only style columns 1-6 instead of using eachCell
    for (let colNumber = 1; colNumber <= 6; colNumber++) {
      const cell = row.getCell(colNumber);

      // Borders for all cells
      cell.border = {
        top: { style: 'thin', color: { argb: '000000' } },
        left: { style: 'thin', color: { argb: '000000' } },
        bottom: { style: 'thin', color: { argb: '000000' } },
        right: { style: 'thin', color: { argb: '000000' } },
      };

      // Alternate row colors
      if (index % 2 === 1) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'F8F9FA' },
        };
      }

      // Format currency columns (2-3)
      if (colNumber >= 2 && colNumber <= 3) {
        //cell.numFmt = '#,##0.00';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.alignment = { vertical: 'middle' };
      }
    }

    row.height = 20;
  });

  // Add totals row
  const totalsRowIndex = data.length + 6;
  const totalsRow = worksheet.getRow(totalsRowIndex);

  totalsRow.getCell(1).value = 'المجموع';
  totalsRow.getCell(2).value = toArabicNumerals(totalDues.toFixed(2));
  totalsRow.getCell(3).value = toArabicNumerals(totalReceipts.toFixed(2));

  // Style totals row
  totalsRow.eachCell((cell, colNumber) => {
    cell.font = { bold: true };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'D9E2F3' },
    };
    cell.border = {
      top: { style: 'thick', color: { argb: '000000' } },
      left: { style: 'thin', color: { argb: '000000' } },
      bottom: { style: 'thick', color: { argb: '000000' } },
      right: { style: 'thin', color: { argb: '000000' } },
    };

    if (colNumber >= 2 && colNumber <= 3) {
      //cell.numFmt = '#,##0.00';
      cell.alignment = { horizontal: 'right', vertical: 'middle' };
    } else {
      cell.alignment = { vertical: 'middle' };
    }
  });
  totalsRow.height = 25;

  // Set print area to cover only the content we generated
  const lastContentRow = totalsRowIndex;
  worksheet.pageSetup = {
    printArea: `A1:F${lastContentRow}`,
    orientation: 'portrait',
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0, // Allow multiple pages vertically if needed
    margins: {
      left: 0.7,
      right: 0.7,
      top: 0.75,
      bottom: 0.75,
      header: 0.3,
      footer: 0.3
    },
    horizontalCentered: true,
    verticalCentered: false
  };

  // Generate Excel file buffer
  const excelBuffer = await workbook.xlsx.writeBuffer();

  // Set response headers
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename=contractors-report-${
      new Date().toISOString().split('T')[0]
    }.xlsx`
  );

  res.send(excelBuffer);
});
