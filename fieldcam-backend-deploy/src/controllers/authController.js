const User = require('../models/User');
const jwt = require('jsonwebtoken');

const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

exports.login = async (req, res) => {
  try {
    let { phone, email } = req.body;
    if (!phone && !email) return res.status(400).json({ message: 'Phone or email required' });

    if (phone) phone = phone.replace(/[\s\-\(\)]/g, '');

    const query = phone ? { phone } : { email };
    let user = await User.findOne(query);
    if (!user) {
      if (phone && phone.startsWith('+91')) user = await User.findOne({ phone: phone.slice(3) });
      if (!user && phone && !phone.startsWith('+')) user = await User.findOne({ phone: `+91${phone}` });
    }
    if (!user) user = await User.create({ phone, email });

    const otp = generateOTP();
    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    console.log(`OTP for ${phone || email}: ${otp}`);
    res.json({ message: 'OTP sent', otp }); // Remove otp in production
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.verifyOTP = async (req, res) => {
  try {
    const { phone, email, otp } = req.body;
    if (!otp) return res.status(400).json({ message: 'OTP required' });

    const user = await User.findOne(phone ? { phone } : { email });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.matchOTP(otp)) return res.status(400).json({ message: 'Invalid or expired OTP' });

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;
    await user.save();

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });

    res.json({ token, user: { id: user._id, phone: user.phone, email: user.email, role: user.role, profile: user.profile } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
