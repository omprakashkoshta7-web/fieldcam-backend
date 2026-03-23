const mongoose = require('mongoose');

const photoChecklistItemSchema = new mongoose.Schema({
  label:    { type: String, required: true },
  required: { type: Boolean, default: true },
  shotType: { type: String, enum: ['Wide Angle', 'Close Up', 'High Detail', 'Standard'], default: 'Standard' },
}, { _id: true });

const serviceSchema = new mongoose.Schema({
  category:     { type: String, required: true },
  name:         { type: String, required: true },
  defaultPrice: { type: Number, default: 0 },
  photoChecklist: [photoChecklistItemSchema],
  workflowRules: {
    serviceLogic:           { type: String, default: '' },
    requireSignature:       { type: Boolean, default: true },
    autoApproveInvoices:    { type: Boolean, default: false },
    notifyClientOnDispatch: { type: Boolean, default: true },
  },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Service', serviceSchema);
