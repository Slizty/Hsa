const Invoice = require('../models/invoiceModel');
const Contractor = require('../models/contractorModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const factory = require('./factory');
const updateContractorDues = require('../utils/updateContractorDues');
const ExcelJS = require('exceljs');
const path = require('path'); // Useful for path manipulation (optional, but good practice)
const fs = require('fs'); // For reading the logo file

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Get all invoices with pagination
exports.getAllInvoices = catchAsync(async (req, res, next) => {
  // Extract query parameters
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  
  // Build query filter
  const filter = {};
  
  // Add search by contractor name OR site if provided
  if (req.query.search) {
    const search = escapeRegex(req.query.search);
    filter.$or = [
      { contractorName: { $regex: search, $options: 'i' } },
      { site: { $regex: search, $options: 'i' } }
    ];
  }
  
  // Get total count for pagination info
  const totalInvoices = await Invoice.countDocuments(filter);
  const totalPages = Math.max(Math.ceil(totalInvoices / limit), 1);
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const skip = (safePage - 1) * limit;
  
  // Fetch invoices with pagination, sorted by date (newest first)
  const invoices = await Invoice.find(filter)
    .sort({ date: -1 })
    .skip(skip)
    .limit(limit);
  
  res.status(200).json({
    status: 'success',
    results: invoices.length,
    totalResults: totalInvoices,
    page: safePage,
    totalPages,
    data: invoices,
  });
});
exports.getInvoice = factory.getOne(Invoice);

// Update an invoice (loads and saves so model validation/recalculation runs)
exports.updateInvoice = catchAsync(async (req, res, next) => {
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) {
    return next(new AppError('No invoice found with that ID', 404));
  }

  const oldContractorName = invoice.contractorName;
  const allowedFields = [
    'contractorName',
    'site',
    'invoiceNumber',
    'date',
    'status',
    'items',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      invoice[field] = req.body[field];
    }
  }

  await invoice.save();

  // Recalculate dues for the affected contractor(s)
  await updateContractorDues(oldContractorName);
  if (invoice.contractorName !== oldContractorName) {
    await updateContractorDues(invoice.contractorName);
  }

  res.status(200).json({
    status: 'success',
    data: invoice,
  });
});

exports.deleteInvoice = catchAsync(async (req, res, next) => {
  // Delete the invoice first so we know it actually existed
  const invoice = await Invoice.findByIdAndDelete(req.params.id);

  if (!invoice) {
    return next(new AppError('No invoice found with that ID', 404));
  }

  // Recalculate contractor dues from the remaining invoices/receipts
  await updateContractorDues(invoice.contractorName);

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

  // Get the next invoice number for this contractor+site combination
  const invoiceNumber = await Invoice.getNextInvoiceNumber(
    contractorName,
    site
  );

  // Create new invoice
  const invoice = new Invoice({ contractorName, site, invoiceNumber });
  // Cache contractor on document to avoid redundant DB fetches in pre-save middleware
  invoice._contractor = contractor;

  // Add each item to the invoice
  if (items && Array.isArray(items)) {
    for (const item of items) {
      try {
        await invoice.addItem(item.equipmentName, item.amount, contractor);
      } catch (error) {
        return next(new AppError(error.message, 400));
      }
    }
  }

  // Save the invoice
  await invoice.save();

  // Recalculate contractor's dues from source of truth
  await updateContractorDues(contractorName);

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

    // Recalculate contractor's dues from source of truth
    await updateContractorDues(invoice.contractorName);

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

  await invoice.save();

  // Recalculate contractor's dues from source of truth
  await updateContractorDues(invoice.contractorName);

  res.status(200).json({
    status: 'success',
    data: invoice,
  });
});

// Update an item in an existing invoice
exports.updateInvoiceItem = catchAsync(async (req, res, next) => {
  const { itemId } = req.params;
  const { amount } = req.body;

  if (!amount || amount <= 0) {
    return next(new AppError('Please provide a valid amount', 400));
  }

  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) {
    return next(new AppError('No invoice found with that ID', 404));
  }

  // Find the item
  const item = invoice.items.find((item) => item._id.toString() === itemId);

  if (!item) {
    return next(
      new AppError('No item found with that ID in this invoice', 404)
    );
  }

  // Update the item amount and recalculate total price
  item.amount = amount;
  item.totalPrice = item.unitPrice * amount;

  // Recalculate invoice total
  invoice.totalAmount = invoice.items.reduce(
    (total, item) => total + item.totalPrice,
    0
  );

  await invoice.save();

  // Recalculate contractor's dues from source of truth
  await updateContractorDues(invoice.contractorName);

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
  
  // Extract query parameters for pagination
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const skip = (page - 1) * limit;
  
  // Get total count
  const totalInvoices = await Invoice.countDocuments({ contractorName });
  
  // Fetch invoices with pagination, sorted by date (newest first)
  const invoices = await Invoice.find({ contractorName })
    .sort({ date: -1 })
    .skip(skip)
    .limit(limit);

  res.status(200).json({
    status: 'success',
    results: invoices.length,
    totalResults: totalInvoices,
    page,
    totalPages: Math.ceil(totalInvoices / limit),
    data: invoices,
  });
});

// Lightweight endpoint for print modal - returns all invoices without items array
exports.getInvoiceSummaries = catchAsync(async (req, res, next) => {
  const invoices = await Invoice.find()
    .select('contractorName site date totalAmount status invoiceNumber')
    .sort({ date: -1 })
    .lean();

  res.status(200).json({
    status: 'success',
    results: invoices.length,
    data: invoices,
  });
});

// Add this after the existing functions
exports.generateExcel = catchAsync(async (req, res, next) => {
  const { invoiceId } = req.body;

  if (!invoiceId) {
    console.log('No invoice ID provided');
    return next(new AppError('Invoice ID is required', 400));
  }

  const invoice = await Invoice.findById(invoiceId);
  if (!invoice) {
    return next(new AppError('Invoice not found', 404));
  }

  const contractor = await Contractor.findOne({ name: invoice.contractorName });
  if (!contractor) {
    return next(
      new AppError(`Contractor "${invoice.contractorName}" not found`, 404)
    );
  }

  const toArabicNumerals = (num) => {
    if (num === undefined || num === null) return '';
    const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return num
      .toString()
      .replace(/[0-9]/g, (match) => arabicNumerals[parseInt(match)]);
  };

  const formatNumber = (num) => {
    if (num === undefined || num === null) return 0;
    const number = typeof num === 'number' ? num : parseFloat(num);
    // Return actual number so Excel keeps it numeric
    return Number.isInteger(number) ? number : Math.round(number * 100) / 100;
  };

  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Invoice');

    // Set default font for the entire worksheet
    worksheet.properties.defaultRowHeight = 25;

    // Define current date
    const currentDate = new Date();

    // Style function for cells
    const styleBorderedCell = (cell, isBold = true) => {
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
      cell.font = { bold: true, size: 11 };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    };

    // Function to add thick outer border to a range
    const addThickOuterBorder = (startCell, endCell) => {
      const startAddress = worksheet.getCell(startCell)._address;
      const endAddress = worksheet.getCell(endCell)._address;
      const range = worksheet.getCell(startAddress + ':' + endAddress);

      // Add thick borders to the outer edges only
      for (let row = range._firstRow; row <= range._lastRow; row++) {
        const firstCell = worksheet.getCell(row, range._firstCol);
        const lastCell = worksheet.getCell(row, range._lastCol);

        firstCell.border = {
          ...firstCell.border,
          left: { style: 'thick' },
        };
        lastCell.border = {
          ...lastCell.border,
          right: { style: 'thick' },
        };
      }

      // Add thick borders to top and bottom
      for (let col = range._firstCol; col <= range._lastCol; col++) {
        const topCell = worksheet.getCell(range._firstRow, col);
        const bottomCell = worksheet.getCell(range._lastRow, col);

        topCell.border = {
          ...topCell.border,
          top: { style: 'thick' },
        };
        bottomCell.border = {
          ...bottomCell.border,
          bottom: { style: 'thick' },
        };
      }
    };

    // Create logo area - merge cells for logo space
    worksheet.mergeCells('A1:B3');

    try {
      // Try to read the logo file and convert to base64
      const logoPath = path.join(__dirname, '..', 'public', 'Hsa.png');
      const logoBuffer = fs.readFileSync(logoPath);
      const base64Logo = logoBuffer.toString('base64');

      const logoId = workbook.addImage({
        base64: base64Logo,
        extension: 'png',
      });

      worksheet.addImage(logoId, {
        tl: { col: 0, row: 0, colOff: 0, rowOff: 0 },
        br: { col: 2, row: 3, colOff: 0, rowOff: 2 },
        editAs: 'absolute',
      });
    } catch (error) {
      console.warn('Could not load logo:', error.message);
      // Continue without logo
    }
    // Center the logo in the merged cell
    const logoCell = worksheet.getCell('A1');
    logoCell.alignment = { horizontal: 'center', vertical: 'middle' };

    // Company header
    worksheet.mergeCells('C1:H1');
    const companyHeader = worksheet.getCell('C1');
    companyHeader.value =
      'الشركة الهندسية للمقاولات العامة و إنشاء و رصف الطرق';
    companyHeader.font = { size: 16, bold: true };
    companyHeader.alignment = { horizontal: 'center', vertical: 'middle' };

    // Document title
    worksheet.mergeCells('C2:H2');
    const docTitle = worksheet.getCell('C2');
    docTitle.value = 'مستخلص أعمال مقاولي الباطن';
    docTitle.font = { size: 14, bold: true };
    docTitle.alignment = { horizontal: 'center', vertical: 'middle' };

    // Date row - with thick borders
    worksheet.mergeCells('C3:E3');
    const dateCell = worksheet.getCell('C3');
    dateCell.value = `${currentDate.getDate()}/${
      currentDate.getMonth() + 1
    }/${currentDate.getFullYear()}`;
    dateCell.font = { bold: true, size: 14 };
    dateCell.alignment = { horizontal: 'center', vertical: 'middle' };
    dateCell.border = {
      top: { style: 'thick' },
      left: { style: 'thick' },
      bottom: { style: 'thick' },
      right: { style: 'thin' },
    };

    worksheet.mergeCells('F3:H3');
    const dateLabelCell = worksheet.getCell('F3');
    dateLabelCell.value = 'التاريخ';
    dateLabelCell.font = { bold: true, size: 14 };
    dateLabelCell.alignment = { horizontal: 'center', vertical: 'middle' };
    dateLabelCell.border = {
      top: { style: 'thick' },
      left: { style: 'thin' },
      bottom: { style: 'thick' },
      right: { style: 'thick' },
    };

    // Contractor details section - centered alignment
    const detailsStartRow = 5;

    // Contractor name
    worksheet.mergeCells(`A${detailsStartRow}:C${detailsStartRow}`);
    worksheet.getCell(`A${detailsStartRow}`).value = invoice.contractorName;
    worksheet.getCell(`A${detailsStartRow}`).alignment = {
      horizontal: 'center',
      vertical: 'middle',
    };
    worksheet.getCell(`A${detailsStartRow}`).border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };

    worksheet.mergeCells(`D${detailsStartRow}:E${detailsStartRow}`);
    worksheet.getCell(`D${detailsStartRow}`).value = 'اسم المقاول';
    worksheet.getCell(`D${detailsStartRow}`).alignment = {
      horizontal: 'center',
      vertical: 'middle',
    };
    worksheet.getCell(`D${detailsStartRow}`).border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };

    // Invoice number - centered alignment
    worksheet.mergeCells(`F${detailsStartRow}:F${detailsStartRow}`);
    worksheet.getCell(`F${detailsStartRow}`).value = toArabicNumerals(
      invoice.invoiceNumber
    );
    worksheet.getCell(`F${detailsStartRow}`).alignment = {
      horizontal: 'center',
      vertical: 'middle',
    };
    worksheet.getCell(`F${detailsStartRow}`).border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };

    worksheet.mergeCells(`G${detailsStartRow}:H${detailsStartRow}`);
    worksheet.getCell(`G${detailsStartRow}`).value = 'رقم المستخلص';
    worksheet.getCell(`G${detailsStartRow}`).alignment = {
      horizontal: 'center',
      vertical: 'middle',
    };

    worksheet.getCell(`G${detailsStartRow}`).border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };

    // Work type - centered alignment
    worksheet.mergeCells(`A${detailsStartRow + 1}:C${detailsStartRow + 1}`);
    worksheet.getCell(`A${detailsStartRow + 1}`).value = invoice.site || '';
    worksheet.getCell(`A${detailsStartRow + 1}`).alignment = {
      horizontal: 'center',
      vertical: 'middle',
    };
    worksheet.getCell(`A${detailsStartRow + 1}`).border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };

    worksheet.mergeCells(`D${detailsStartRow + 1}:E${detailsStartRow + 1}`);
    worksheet.getCell(`D${detailsStartRow + 1}`).value = ':الموقع';
    worksheet.getCell(`D${detailsStartRow + 1}`).alignment = {
      horizontal: 'center',
      vertical: 'middle',
    };
    worksheet.getCell(`D${detailsStartRow + 1}`).border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };

    // Add borders to contractor details section
    for (let row = detailsStartRow; row <= detailsStartRow + 1; row++) {
      for (let col = 1; col <= 8; col++) {
        const cell = worksheet.getCell(row, col);
        if (cell.font) {
          cell.font.bold = true;
        } else {
          cell.font = { bold: true, size: 12 };
        }
      }
    }

    // Table headers - Row 8
    const headerRow = 8;
    const headers = [
      'القيمة الإجمالية',
      'الإجمالي',
      'الحالي',
      'السابق',
      'السعر',
      'الوحدة',
      'بيان الأعمال',
      'م',
    ];

    headers.forEach((header, idx) => {
      const cell = worksheet.getCell(headerRow, idx + 1);
      cell.value = header;
      styleBorderedCell(cell, true);
    });

    // Get previous invoices for the same contractor and site with lower invoice numbers
    const previousInvoices = await Invoice.find({
      contractorName: invoice.contractorName,
      site: invoice.site,
      invoiceNumber: { $lt: invoice.invoiceNumber },
    })
      .select('items.equipmentName items.amount')
      .lean();

    // Calculate previous amounts for each equipment
    const previousAmounts = {};
    previousInvoices.forEach((prevInvoice) => {
      prevInvoice.items.forEach((item) => {
        previousAmounts[item.equipmentName] =
          (previousAmounts[item.equipmentName] || 0) + item.amount;
      });
    });

    // Create a map of equipment prices and types from contractor's equipment list
    const equipmentPrices = {};
    const equipmentTypes = {};
    contractor.equipment.forEach((eq) => {
      equipmentPrices[eq.name] = eq.type === 'equipment' ? eq.daily : eq.price;
      equipmentTypes[eq.name] = eq.type === 'equipment' ? 'يومية' : 'سعر';
    });

    // Create a set of all equipment names (current and previous)
    const allEquipment = new Set([
      ...invoice.items.map((item) => item.equipmentName),
      ...Object.keys(previousAmounts),
    ]);

    // Add items - mirrored order
    let currentRow = headerRow + 1;

    // Convert set to array and sort for consistent ordering
    let grandTotal = 0; // Track the sum of all totals

    // Calculate total previous value (sum of previous amount × price for all equipment)
    let totalPreviousValue = 0;
    Array.from(allEquipment).forEach((equipmentName) => {
      const previousAmount = previousAmounts[equipmentName] || 0;
      const price = equipmentPrices[equipmentName] || 0;
      totalPreviousValue += previousAmount * price;
    });

    Array.from(allEquipment)
      .sort()
      .forEach((equipmentName, index) => {
        const currentItem = invoice.items.find(
          (item) => item.equipmentName === equipmentName
        );
        const row = worksheet.getRow(currentRow);

        // Calculate amounts
        const currentAmount = currentItem ? currentItem.amount : 0;
        const previousAmount = previousAmounts[equipmentName] || 0;
        const totalAmount = currentAmount + previousAmount;
        const price = equipmentPrices[equipmentName] || 0;
        const total = totalAmount * price;

        // Add to grand total
        grandTotal += total;

        // Fill cells in order
        row.getCell(1).value = formatNumber(total); // Total (Total amount × Price)
        row.getCell(2).value = totalAmount || ''; // Total amount (Current + Previous)
        row.getCell(3).value = currentItem ? currentItem.amount : ''; // Current
        row.getCell(4).value = previousAmount || ''; // Previous
        row.getCell(5).value = formatNumber(price); // Price (always show)
        row.getCell(6).value = equipmentTypes[equipmentName] || ''; // الوحدة
        row.getCell(7).value = equipmentName; // Equipment name
        row.getCell(8).value = index + 1; // Index

        // Style all cells in the row
        for (let i = 1; i <= 8; i++) {
          styleBorderedCell(row.getCell(i));
        }

        currentRow++;
      });

    // Total row - mirrored
    const totalRow = currentRow + 1;
    worksheet.mergeCells(`B${totalRow}:H${totalRow}`);
    const totalLabelCell = worksheet.getCell(`B${totalRow}`);
    totalLabelCell.value = ' الإجمالي';
    styleBorderedCell(totalLabelCell, true);

    const totalAmountCell = worksheet.getCell(`A${totalRow}`);
    totalAmountCell.value = formatNumber(grandTotal); // Use the calculated grand total
    styleBorderedCell(totalAmountCell, true);

    // Footer section - mirrored
    const footerStartRow = totalRow + 3;
    const footerLabels = [
      'خصم ضمان الاعمال ( % )',
      'خصم ما سبق صرفه',
      'خصميات اخرى',
      'مجموع الحسميات',
      'المستحق صرفه',
    ];

    footerLabels.forEach((label, idx) => {
      const row = footerStartRow + idx;
      worksheet.mergeCells(`B${row}:H${row}`);
      const labelCell = worksheet.getCell(`B${row}`);
      labelCell.value = label;
      labelCell.alignment = { horizontal: 'center', vertical: 'middle' };
      labelCell.font = { bold: true, size: 11 };

      const valueCell = worksheet.getCell(`A${row}`);
      // Set values for footer rows
      if (idx === 1) {
        // خصم ما سبق صرفه
        valueCell.value = formatNumber(totalPreviousValue);
      } else if (idx === 4) {
        // المستحق صرفه = الاجمالي - (خصم ما سبق صرفه + خصميات اخرى)
        // Use Excel formula so user can edit deduction values and it auto-recalculates
        const totalCellRef = `A${totalRow}`;
        const prevDeductionRef = `A${footerStartRow + 1}`;
        const otherDeductionRef = `A${footerStartRow + 2}`;
        valueCell.value = { formula: `${totalCellRef}-(${prevDeductionRef}+${otherDeductionRef})` };
      } else {
        valueCell.value = 0;
      }
      styleBorderedCell(valueCell, true);

      // Apply borders to entire footer rows
      for (let col = 1; col <= 8; col++) {
        const cell = worksheet.getCell(row, col);
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
        if (!cell.font) cell.font = { bold: true, size: 11 };
      }
    });

    // Signature section
    const signatureRow = footerStartRow + 7;
    const signatures = [
      {
        titleCol: 'H',
        mergeStart: 'F',
        mergeEnd: 'G',
        text: 'الاعتماد',
      },
      { titleCol: 'E', mergeStart: 'C', mergeEnd: 'D', text: 'مدير المشروع' },
      {
        titleCol: 'B',
        mergeStart: 'A',
        mergeEnd: 'A',
        text: 'الحسابات',
      },
    ];

    signatures.forEach(({ titleCol, mergeStart, mergeEnd, text }) => {
      // Set the title
      const titleCell = worksheet.getCell(`${titleCol}${signatureRow}`);
      titleCell.value = text;
      titleCell.font = { bold: true, size: 12 };
      titleCell.alignment = { horizontal: 'center', vertical: 'middle' };

      // Merge cells for signature space if needed
      if (mergeStart !== mergeEnd) {
        worksheet.mergeCells(
          `${mergeStart}${signatureRow}:${mergeEnd}${signatureRow}`
        );
      }

      // Style the signature space
      const signatureCell = worksheet.getCell(`${mergeStart}${signatureRow}`);
      signatureCell.font = { bold: true, size: 12 };
      signatureCell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Add borders to signature section
    for (let col = 1; col <= 8; col++) {
      const cell = worksheet.getCell(signatureRow, col);
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    }

    // Set column widths - maintain same widths but in reverse order
    const widths = [15, 15, 15, 15, 15, 10, 20, 8];
    worksheet.columns.forEach((column, idx) => {
      column.width = widths[idx];
    });

    // After all content is added, add thick outer border to the entire printable area
    const lastContentRow = footerStartRow + 7; // This is the signature row
    addThickOuterBorder('A1', `H${lastContentRow}`);

    // Set print area to cover only the content we generated
    worksheet.pageSetup = {
      printArea: `A1:H${lastContentRow}`,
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
        footer: 0.3,
      },
      horizontalCentered: true,
      verticalCentered: false,
    };

    // Generate Excel file buffer
    const excelBuffer = await workbook.xlsx.writeBuffer();

    // Set response headers
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    const formattedDate = new Date(invoice.date)
      .toLocaleDateString('en-GB')
      .replace(/\//g, '-');
    const safeContractorName = invoice.contractorName.replace(
      /[^\x00-\x7F]/g,
      ''
    );
    const filename = `${safeContractorName}_${formattedDate}.xlsx`;

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(
        filename
      )}`
    );

    res.send(excelBuffer);
  } catch (error) {
    console.error('Excel generation error:', error);
    return next(
      new AppError('Failed to generate Excel file: ' + error.message, 500)
    );
  }
});
