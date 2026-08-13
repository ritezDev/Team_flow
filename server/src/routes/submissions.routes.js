const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const {
  createSubmission,
  getTaskSubmissions,
  getSubmissionDetails,
  createReview,
} = require('../controllers/submissions.controller');
const { protect } = require('../middlewares/auth.middleware');

// Create uploads directory if it doesn't exist
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage engine configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Save file with timestamp prefix to avoid collisions
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Avoid executable files
    const filetypes = /jpeg|jpg|png|gif|pdf|doc|docx|xls|xlsx|zip|rar|txt/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Only standard documents, images, and archives are allowed. No executables!'));
    }
  },
});

const router = express.Router();

router.use(protect);

router.post('/', upload.single('file'), createSubmission);
router.get('/task/:taskId', getTaskSubmissions);
router.get('/:id', getSubmissionDetails);
router.post('/:submissionId/reviews', createReview);

module.exports = router;
