const router = require('express').Router();
const auth = require('../middleware/auth');
const { getInvoices, getInvoiceById, createInvoice, updateInvoice, submitInvoice } = require('../controllers/invoiceController');
const { downloadPdf } = require('../controllers/invoicePdfController');

router.get('/',             auth, getInvoices);
router.get('/:id/pdf',      auth, downloadPdf);
router.get('/:id',          auth, getInvoiceById);
router.post('/',            auth, createInvoice);
router.patch('/:id',        auth, updateInvoice);
router.patch('/:id/submit', auth, submitInvoice);

module.exports = router;
