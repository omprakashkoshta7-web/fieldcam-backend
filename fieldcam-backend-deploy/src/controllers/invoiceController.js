const Invoice = require('../models/Invoice');

exports.getInvoices = async (req, res) => {
  try {
    const invoices = await Invoice.find({ vendor: req.user._id }).populate('project', 'projectNumber address title client').sort({ createdAt: -1 });
    res.json(invoices);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getInvoiceById = async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ _id: req.params.id, vendor: req.user._id }).populate('project', 'projectNumber address title client');
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    res.json(invoice);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.createInvoice = async (req, res) => {
  try {
    const { project, amount, tax, description, dueDate, billTo, vendorName, vendorEmail, lineItems, invoiceDate } = req.body;
    const invoice = await Invoice.create({ vendor: req.user._id, project: project || undefined, amount, tax: tax || 0, description, dueDate, billTo, vendorName, vendorEmail, lineItems: lineItems || [], invoiceDate: invoiceDate || new Date(), status: 'Draft' });
    res.status(201).json(invoice);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.updateInvoice = async (req, res) => {
  try {
    const { amount, tax, description, dueDate, billTo, vendorName, vendorEmail, lineItems, invoiceDate } = req.body;
    const invoice = await Invoice.findOneAndUpdate(
      { _id: req.params.id, vendor: req.user._id, status: 'Draft' },
      { amount, tax, description, dueDate, billTo, vendorName, vendorEmail, lineItems, invoiceDate },
      { new: true }
    );
    if (!invoice) return res.status(404).json({ message: 'Invoice not found or already submitted' });
    res.json(invoice);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.submitInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findOneAndUpdate(
      { _id: req.params.id, vendor: req.user._id, status: 'Draft' },
      { status: 'Submitted' }, { new: true }
    );
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    res.json(invoice);
  } catch (err) { res.status(500).json({ message: err.message }); }
};
