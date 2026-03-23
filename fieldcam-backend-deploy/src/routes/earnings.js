const router = require('express').Router();
const auth = require('../middleware/auth');
const { getEarnings, getPayments } = require('../controllers/earningsController');

router.get('/', auth, getEarnings);
router.get('/payments', auth, getPayments);

module.exports = router;
