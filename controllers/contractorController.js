const Contractor = require('../models/contractorModel');
const factory = require('./factory');

exports.getAllContractors = factory.getAll(Contractor);
exports.getContractor = factory.getOne(Contractor);
exports.createContractor = factory.createOne(Contractor);
exports.updateContractor = factory.updateOne(Contractor);
exports.deleteContractor = factory.deleteOne(Contractor);
