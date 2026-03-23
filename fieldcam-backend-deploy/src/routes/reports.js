const router = require('express').Router();
const auth = require('../middleware/auth');
const { getReports } = require('../controllers/reportsController');

router.get('/', auth, getReports);

module.exports = router;
