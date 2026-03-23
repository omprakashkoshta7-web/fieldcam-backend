const router = require('express').Router();
const { login, verifyOTP } = require('../controllers/authController');

router.post('/login', login);
router.post('/verify-otp', verifyOTP);

module.exports = router;
