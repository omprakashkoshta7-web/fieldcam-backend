const router = require('express').Router();
const adminAuth = require('../middleware/adminAuth');
const c  = require('../controllers/adminController');
const sc = require('../controllers/serviceController');

router.post('/login', c.adminLogin);

router.get('/dashboard', adminAuth, c.getDashboard);

router.get('/users',        adminAuth, c.getUsers);
router.post('/users',       adminAuth, c.createUser);
router.patch('/users/:id',  adminAuth, c.updateUser);
router.delete('/users/:id', adminAuth, c.deleteUser);

router.get('/projects',              adminAuth, c.getProjects);
router.get('/projects/:id',          adminAuth, c.getProjectById);
router.post('/projects',             adminAuth, c.createProject);
router.patch('/projects/:id',        adminAuth, c.updateProject);
router.patch('/projects/:id/approve',adminAuth, c.approveProject);
router.patch('/projects/:id/reject', adminAuth, c.rejectProject);
router.patch('/projects/:id/assign', adminAuth, c.assignProject);
router.delete('/projects/:id',       adminAuth, c.deleteProject);

router.get('/photos',              adminAuth, c.getPhotos);
router.patch('/photos/:id/status', adminAuth, c.updatePhotoStatus);
router.delete('/photos/:id',       adminAuth, c.deletePhoto);

router.get('/invoices',              adminAuth, c.getInvoices);
router.post('/invoices',             adminAuth, c.createInvoice);
router.patch('/invoices/:id/status', adminAuth, c.updateInvoiceStatus);
router.delete('/invoices/:id',       adminAuth, c.deleteInvoice);

router.get('/reports', adminAuth, c.getReports);

router.get('/services',       adminAuth, sc.getServices);
router.get('/services/:id',   adminAuth, sc.getServiceById);
router.post('/services',      adminAuth, sc.createService);
router.patch('/services/:id', adminAuth, sc.updateService);
router.delete('/services/:id',adminAuth, sc.deleteService);

module.exports = router;
