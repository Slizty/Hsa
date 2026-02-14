const Contractor = require('../models/contractorModel');
const factory = require('./factory');

exports.getAllContractors = factory.getAll(Contractor);
exports.getContractor = factory.getOne(Contractor);
exports.createContractor = factory.createOne(Contractor);
exports.updateContractor = async (req, res, next) => {
  console.log('updateContractor called with URL:', req.originalUrl);
  console.log('Params:', req.params);
  return factory.updateOne(Contractor)(req, res, next);
};
exports.deleteContractor = factory.deleteOne(Contractor);

exports.updateEquipment = async (req, res) => {
  try {
    const { id, equipmentIndex } = req.params;
    const updateData = req.body;

    // First, get the contractor to check equipment type
    const contractor = await Contractor.findById(id);
    if (!contractor) {
      return res
        .status(404)
        .json({ status: 'fail', message: 'Contractor not found' });
    }

    // Clone update data to avoid modifying the request body
    const processedData = { ...updateData };

    // Apply the logic from both middlewares
    const equipmentType = contractor.equipment[equipmentIndex].type;

    if (equipmentType === 'resource' && processedData.daily) {
      // From first middleware: For resource type, convert daily to price
      processedData.price = processedData.daily;
      delete processedData.daily;
    } else if (equipmentType === 'equipment' && processedData.price) {
      // From second middleware: For equipment type, convert price to daily
      processedData.daily = processedData.price;
      delete processedData.price;
    }

    // Prepare update fields
    const updateField = {};
    for (const key in processedData) {
      updateField[`equipment.${equipmentIndex}.${key}`] = processedData[key];
    }

    // Update the document
    const updatedContractor = await Contractor.findByIdAndUpdate(
      id,
      { $set: updateField },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      status: 'success',
      data: { contractor: updatedContractor },
    });
  } catch (err) {
    res.status(400).json({
      status: 'error',
      message: err.message,
    });
  }
};

exports.addEquipment = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, type, daily, price } = req.body;

    if (!name || !type) {
      return res
        .status(400)
        .json({ status: 'fail', message: 'Name and type are required' });
    }

    const newEquipment = { name, type };
    if (type === 'equipment') {
      newEquipment.daily = daily || price || 0;
    } else {
      newEquipment.price = price || daily || 0;
    }

    const contractor = await Contractor.findByIdAndUpdate(
      id,
      { $push: { equipment: newEquipment } },
      { new: true, runValidators: true }
    );

    if (!contractor) {
      return res
        .status(404)
        .json({ status: 'fail', message: 'Contractor not found' });
    }

    res.status(201).json({
      status: 'success',
      data: { contractor },
    });
  } catch (err) {
    res.status(400).json({
      status: 'error',
      message: err.message,
    });
  }
};
