const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Fungsi sanitasi nama file: buang path traversal, spasi, dan karakter spesial
const sanitizeFilename = (originalName) => {
  const ext = path.extname(originalName).toLowerCase();
  const baseName = path.basename(originalName, ext);
  const cleanBase = baseName
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 80);
  const uniquePrefix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  return `${uniquePrefix}_${cleanBase}${ext}`;
};

const createUploader = (subFolder = 'misc', maxSizeBytes = 20 * 1024 * 1024) => {
  const targetDir = path.join(__dirname, `../../uploads/${subFolder}`);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, targetDir);
    },
    filename: (req, file, cb) => {
      cb(null, sanitizeFilename(file.originalname));
    },
  });

  return multer({
    storage,
    limits: {
      fileSize: maxSizeBytes,
    },
  });
};

const materialUpload = createUploader('materials', 50 * 1024 * 1024);
const assignmentUpload = createUploader('assignments', 20 * 1024 * 1024);
const submissionUpload = createUploader('submissions', 30 * 1024 * 1024);
const attendanceUpload = createUploader('attendance', 10 * 1024 * 1024);

module.exports = {
  sanitizeFilename,
  materialUpload,
  assignmentUpload,
  submissionUpload,
  attendanceUpload,
};

