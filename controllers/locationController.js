const Location = require('../models/locationModel');
const Invoice = require('../models/invoiceModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

// Get all locations
exports.getAllLocations = catchAsync(async (req, res, next) => {
  const locations = await Location.find().sort({ name: 1 });

  res.status(200).json({
    status: 'success',
    results: locations.length,
    data: locations,
  });
});

// Create a new location
exports.createLocation = catchAsync(async (req, res, next) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    return next(new AppError('Please provide a location name', 400));
  }

  // Check if location already exists
  const existing = await Location.findOne({ name: name.trim() });
  if (existing) {
    return next(new AppError('هذا الموقع موجود بالفعل', 400));
  }

  const location = await Location.create({ name: name.trim() });

  res.status(201).json({
    status: 'success',
    data: location,
  });
});

// Update a location
exports.updateLocation = catchAsync(async (req, res, next) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    return next(new AppError('Please provide a location name', 400));
  }

  const location = await Location.findByIdAndUpdate(
    req.params.id,
    { name: name.trim() },
    { new: true, runValidators: true }
  );

  if (!location) {
    return next(new AppError('No location found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: location,
  });
});

// Delete a location (blocked if referenced by invoices)
exports.deleteLocation = catchAsync(async (req, res, next) => {
  const location = await Location.findById(req.params.id);

  if (!location) {
    return next(new AppError('No location found with that ID', 404));
  }

  // Check if any invoice references this location
  const invoiceCount = await Invoice.countDocuments({ site: location.name });
  if (invoiceCount > 0) {
    return next(
      new AppError(
        `لا يمكن حذف هذا الموقع لأنه مرتبط بـ ${invoiceCount} مستخلص`,
        400
      )
    );
  }

  await Location.findByIdAndDelete(req.params.id);

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

// Seed locations from existing invoices
exports.seedLocations = catchAsync(async (req, res, next) => {
  // Get all distinct site values from invoices
  const sites = await Invoice.distinct('site');

  let created = 0;
  for (const site of sites) {
    if (site && site.trim()) {
      const exists = await Location.findOne({ name: site.trim() });
      if (!exists) {
        await Location.create({ name: site.trim() });
        created++;
      }
    }
  }

  res.status(200).json({
    status: 'success',
    message: `Seeded ${created} new locations from existing invoices`,
    created,
  });
});
