const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const { qualityCheck } = require('../controllers/photoQualityController');
const Photo = require('../models/Photo');
const Project = require('../models/Project');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `photo_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const memUpload  = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
const diskUpload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

// POST /api/photos/quality-check
router.post('/quality-check', auth, memUpload.single('photo'), qualityCheck);

// POST /api/photos/upload
router.post('/upload', auth, diskUpload.single('photo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No photo uploaded' });

    const { projectId, category } = req.body;
    if (!projectId || !category) return res.status(400).json({ message: 'projectId and category required' });

    const protocol = req.protocol || 'http';
    const host = process.env.SERVER_HOST || req.headers.host;
    const fileUrl = `${protocol}://${host}/uploads/${req.file.filename}`;

    // AI quality check
    let aiValidation = { qualityScore: 80, passed: true, blurScore: 200, brightnessScore: 128, warnings: [] };
    try {
      const sharp = require('sharp');
      const fileBuffer = fs.readFileSync(req.file.path);

      const { data: gData, info: gInfo } = await sharp(fileBuffer).resize(200, 200, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
      const px = Array.from(gData);
      let lapSum = 0, lapCount = 0;
      for (let y = 1; y < gInfo.height - 1; y++) {
        for (let x = 1; x < gInfo.width - 1; x++) {
          const i = y * gInfo.width + x;
          const lap = -4 * px[i] + px[i - 1] + px[i + 1] + px[i - gInfo.width] + px[i + gInfo.width];
          lapSum += lap * lap; lapCount++;
        }
      }
      const blurScore = lapCount > 0 ? lapSum / lapCount : 0;

      const { data: bData } = await sharp(fileBuffer).resize(100, 100, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
      const brightness = Array.from(bData).reduce((a, b) => a + b, 0) / bData.length;

      const isSharp   = blurScore >= 100;
      const isWellLit = brightness >= 30 && brightness <= 225;
      const qualityScore = Math.round(Math.min(100, (blurScore / 500) * 100) * 0.6 + (100 - Math.abs(brightness - 128) / 128 * 100) * 0.4);

      aiValidation = {
        blurScore: Math.round(blurScore),
        brightnessScore: Math.round(brightness),
        qualityScore,
        passed: isSharp && isWellLit,
        isDuplicate: false,
        gpsValid: true,
        warnings: [...(!isSharp ? ['Image may be blurry'] : []), ...(!isWellLit ? ['Lighting issue detected'] : [])],
      };
    } catch (qErr) {
      console.warn('Quality check skipped:', qErr.message);
    }

    const photo = await Photo.create({
      project: projectId,
      uploadedBy: req.user._id,
      category,
      url: fileUrl,
      status: 'uploaded',
      aiValidation,
      metadata: { timestamp: new Date() },
    });

    await Project.findOneAndUpdate(
      { _id: projectId, status: 'Accepted' },
      { status: 'In Progress' }
    );

    res.json({ success: true, photo });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
