const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/projectController');

router.get('/',          auth, c.getProjects);
router.get('/:id',       auth, c.getProjectById);
router.patch('/:id/accept', auth, c.acceptProject);
router.patch('/:id/reject', auth, c.rejectProject);
router.patch('/:id/submit', auth, c.submitProject);

module.exports = router;
