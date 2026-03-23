const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/db');

dotenv.config();
connectDB();

// Ensure uploads directory exists on fresh deploy
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth',        require('./routes/auth'));
app.use('/api/admin',       require('./routes/admin'));
app.use('/api/projects',    require('./routes/projects'));
app.use('/api/dashboard',   require('./routes/dashboard'));
app.use('/api/earnings',    require('./routes/earnings'));
app.use('/api/invoices',    require('./routes/invoices'));
app.use('/api/profile',     require('./routes/profile'));
app.use('/api/reports',     require('./routes/reports'));
app.use('/api/photos',      require('./routes/photos'));
app.use('/api/team',        require('./routes/team'));
app.use('/api/performance', require('./routes/performance'));
app.use('/api/services',    require('./routes/services'));

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date() }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => console.log(`Server running on port ${PORT}`));
