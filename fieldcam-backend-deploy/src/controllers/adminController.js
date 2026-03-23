const User = require('../models/User');
const Project = require('../models/Project');
const Photo = require('../models/Photo');
const Invoice = require('../models/Invoice');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

exports.adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

    // Hardcoded fallback admin
    if (email === 'admin@fieldworkcam.com' && password === 'Admin@1234') {
      const token = jwt.sign({ id: 'admin_hardcoded', role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' });
      return res.json({ token, user: { id: 'admin_hardcoded', email, role: 'admin', profile: { name: 'Admin', company: 'FieldWork Cam' } } });
    }

    const user = await User.findOne({ email, role: 'admin' });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const valid = user.password?.startsWith('$2') ? await bcrypt.compare(password, user.password) : user.password === password;
    if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, email: user.email, role: user.role, profile: user.profile } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getDashboard = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalVendors, activeVendors, totalProjects, activeProjects, completedProjects, pendingReview, totalPhotos, totalRevenue, monthRevenue, recentProjects, recentUsers] = await Promise.all([
      User.countDocuments({ role: { $in: ['vendor', 'staff'] } }),
      User.countDocuments({ role: { $in: ['vendor', 'staff'] }, isActive: true }),
      Project.countDocuments(),
      Project.countDocuments({ status: { $in: ['Accepted', 'In Progress'] } }),
      Project.countDocuments({ status: { $in: ['Approved', 'Completed'] } }),
      Project.countDocuments({ status: { $in: ['Submitted', 'Under Review'] } }),
      Photo.countDocuments(),
      Invoice.aggregate([{ $match: { status: 'Paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
      Invoice.aggregate([{ $match: { status: 'Paid', createdAt: { $gte: startOfMonth } } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
      Project.find().sort({ updatedAt: -1 }).limit(8).populate('assignedTo', 'profile.name email phone').select('projectNumber title status priority payment deadline address updatedAt'),
      User.find({ role: { $in: ['vendor', 'staff'] } }).sort({ createdAt: -1 }).limit(5).select('profile email phone role isActive createdAt'),
    ]);

    const trend = await Invoice.aggregate([
      { $match: { status: 'Paid', createdAt: { $gte: new Date(now.getFullYear(), now.getMonth() - 5, 1) } } },
      { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, total: { $sum: '$total' } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);
    const statusBreakdown = await Project.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);

    res.json({
      stats: { totalVendors, activeVendors, totalProjects, activeProjects, completedProjects, pendingReview, totalPhotos, totalRevenue: totalRevenue[0]?.total || 0, monthRevenue: monthRevenue[0]?.total || 0 },
      trend: trend.map(t => ({ month: t._id.month, year: t._id.year, amount: t.total })),
      statusBreakdown, recentProjects, recentUsers,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 20 } = req.query;
    const query = {};
    if (role) query.role = role;
    if (search) query.$or = [{ 'profile.name': { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }, { phone: { $regex: search, $options: 'i' } }];
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([User.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).select('-otp -otpExpiry'), User.countDocuments(query)]);
    res.json({ users, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.createUser = async (req, res) => {
  try {
    const { email, phone, role, name, company, password } = req.body;
    const hashed = password ? await bcrypt.hash(password, 10) : undefined;
    const user = await User.create({ email, phone, role: role || 'vendor', isVerified: true, password: hashed, profile: { name, company } });
    res.status(201).json(user);
  } catch (err) { res.status(400).json({ message: err.message }); }
};

exports.updateUser = async (req, res) => {
  try {
    const { name, company, role, isActive } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { $set: { 'profile.name': name, 'profile.company': company, role, isActive } }, { new: true }).select('-otp -otpExpiry');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.deleteUser = async (req, res) => {
  try {
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getProjectById = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id).populate('assignedTo', 'profile.name email phone').populate('assignedBy', 'profile.name email');
    if (!project) return res.status(404).json({ message: 'Project not found' });
    const photos = await Photo.find({ project: project._id }).populate('uploadedBy', 'profile.name email').sort({ createdAt: -1 });
    res.json({ ...project.toObject(), photos });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getProjects = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const query = {};
    if (status && status !== 'All') query.status = status;
    if (search) query.$or = [{ projectNumber: { $regex: search, $options: 'i' } }, { title: { $regex: search, $options: 'i' } }, { address: { $regex: search, $options: 'i' } }];
    const skip = (page - 1) * limit;
    const [projects, total] = await Promise.all([Project.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).populate('assignedTo', 'profile.name email phone').populate('assignedBy', 'profile.name email'), Project.countDocuments(query)]);
    res.json({ projects, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.createProject = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const assignedBy = mongoose.isValidObjectId(req.user._id) ? req.user._id : undefined;
    const project = await Project.create({ ...req.body, ...(assignedBy && { assignedBy }) });
    res.status(201).json(project);
  } catch (err) { res.status(400).json({ message: err.message }); }
};

exports.updateProject = async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, req.body, { new: true }).populate('assignedTo', 'profile.name email');
    if (!project) return res.status(404).json({ message: 'Project not found' });
    res.json(project);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.approveProject = async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, { status: 'Approved', approvedAt: new Date() }, { new: true });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    res.json(project);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.rejectProject = async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, { status: 'Rejected', rejectionReason: req.body.reason || '' }, { new: true });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    res.json(project);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.assignProject = async (req, res) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, { assignedTo: req.body.vendorId, status: 'Assigned' }, { new: true }).populate('assignedTo', 'profile.name email phone');
    if (!project) return res.status(404).json({ message: 'Project not found' });
    res.json(project);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.deleteProject = async (req, res) => {
  try {
    await Project.findByIdAndDelete(req.params.id);
    res.json({ message: 'Project deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getPhotos = async (req, res) => {
  try {
    const { project, status, page = 1, limit = 24 } = req.query;
    const query = {};
    if (project) query.project = project;
    if (status) query.status = status;
    const skip = (page - 1) * limit;
    const [photos, total] = await Promise.all([Photo.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).populate('uploadedBy', 'profile.name email').populate('project', 'projectNumber title address'), Photo.countDocuments(query)]);
    res.json({ photos, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getInvoices = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const query = {};
    if (status && status !== 'All') query.status = status;
    const skip = (page - 1) * limit;
    const [invoices, total] = await Promise.all([Invoice.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).populate('vendor', 'profile.name email phone').populate('project', 'projectNumber title'), Invoice.countDocuments(query)]);
    res.json({ invoices, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.updateInvoiceStatus = async (req, res) => {
  try {
    const update = { status: req.body.status };
    if (req.body.status === 'Paid') update.paidAt = new Date();
    const invoice = await Invoice.findByIdAndUpdate(req.params.id, update, { new: true }).populate('vendor', 'profile.name email').populate('project', 'projectNumber title');
    if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
    res.json(invoice);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.createInvoice = async (req, res) => {
  try {
    res.status(201).json(await Invoice.create(req.body));
  } catch (err) { res.status(400).json({ message: err.message }); }
};

exports.deleteInvoice = async (req, res) => {
  try {
    await Invoice.findByIdAndDelete(req.params.id);
    res.json({ message: 'Invoice deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.updatePhotoStatus = async (req, res) => {
  try {
    const photo = await Photo.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true }).populate('uploadedBy', 'profile.name email').populate('project', 'projectNumber title');
    if (!photo) return res.status(404).json({ message: 'Photo not found' });
    res.json(photo);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.deletePhoto = async (req, res) => {
  try {
    await Photo.findByIdAndDelete(req.params.id);
    res.json({ message: 'Photo deleted' });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getReports = async (req, res) => {
  try {
    const now = new Date();
    const [projectStats, invoiceStats, photoStats, topVendors] = await Promise.all([
      Project.aggregate([{ $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 }, completed: { $sum: { $cond: [{ $in: ['$status', ['Approved', 'Completed']] }, 1, 0] } } } }, { $sort: { '_id.year': 1, '_id.month': 1 } }, { $limit: 12 }]),
      Invoice.aggregate([{ $match: { status: 'Paid' } }, { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, total: { $sum: '$total' } } }, { $sort: { '_id.year': 1, '_id.month': 1 } }, { $limit: 12 }]),
      Photo.aggregate([{ $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } }, { $sort: { '_id.year': 1, '_id.month': 1 } }, { $limit: 12 }]),
      Project.aggregate([{ $match: { status: { $in: ['Approved', 'Completed'] } } }, { $group: { _id: '$assignedTo', completed: { $sum: 1 }, revenue: { $sum: '$payment' } } }, { $sort: { completed: -1 } }, { $limit: 5 }, { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } }, { $unwind: '$user' }, { $project: { completed: 1, revenue: 1, name: '$user.profile.name', email: '$user.email' } }]),
    ]);
    res.json({ projectStats, invoiceStats, photoStats, topVendors });
  } catch (err) { res.status(500).json({ message: err.message }); }
};
