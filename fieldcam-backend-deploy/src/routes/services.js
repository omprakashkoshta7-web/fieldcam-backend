const router = require('express').Router();
const auth = require('../middleware/auth');
const sc = require('../controllers/serviceController');

router.get('/',    auth, sc.getPublicServices);
router.get('/:id', auth, sc.getServiceById);

module.exports = router;
