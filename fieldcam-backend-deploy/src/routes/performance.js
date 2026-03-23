const router = require('express').Router();
const auth = require('../middleware/auth');
const { getPerformance } = require('../controllers/performanceController');

router.get('/', auth, getPerformance);

module.exports = router;
