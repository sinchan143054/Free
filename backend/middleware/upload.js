const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');

const UPLOADS_ROOT = path.resolve(__dirname, '../uploads');

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function createDiskStorage(subfolder) {
  const targetDir = path.join(UPLOADS_ROOT, subfolder);
  ensureDir(targetDir);
  return multer.diskStorage({
    destination(_req, _file, cb) {
      ensureDir(targetDir);
      cb(null, targetDir);
    },
    filename(_req, file, cb) {
      const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
      const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, unique);
    },
  });
}

const RESUME_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const RESUME_EXTS = new Set(['.pdf', '.doc', '.docx']);

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const DOC_MIMES = new Set([
  ...RESUME_MIMES,
  ...IMAGE_MIMES,
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
]);
const DOC_EXTS = new Set(['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp', '.zip', '.txt']);

function makeFilter(allowedMimes, allowedExts, label) {
  return (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (allowedExts.has(ext) && (allowedMimes.has(mime) || mime === 'application/octet-stream')) {
      return cb(null, true);
    }
    return cb(new AppError(`Unsupported ${label} file format (${ext || mime}).`, 400));
  };
}

const uploadResume = multer({
  storage: createDiskStorage('resumes'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: makeFilter(RESUME_MIMES, RESUME_EXTS, 'resume (allowed: PDF, DOC, DOCX)'),
});

const uploadAvatar = multer({
  storage: createDiskStorage('avatars'),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: makeFilter(IMAGE_MIMES, IMAGE_EXTS, 'image (allowed: JPG, PNG, WEBP)'),
});

const uploadSupportingDoc = multer({
  storage: createDiskStorage('documents'),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: makeFilter(DOC_MIMES, DOC_EXTS, 'document'),
});

module.exports = {
  UPLOADS_ROOT,
  uploadResume,
  uploadAvatar,
  uploadSupportingDoc,
};
