const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const VIDEO_EXTS = new Set(['.mp4', '.webm']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.webm']);

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const VIDEO_MIMES = new Set(['video/mp4', 'video/webm']);
const AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/ogg',
  'audio/webm',
]);

const SIZE_LIMITS = {
  image: 5 * 1024 * 1024,   // 5 MB
  audio: 20 * 1024 * 1024,  // 20 MB
  video: 50 * 1024 * 1024,  // 50 MB
};

/**
 * Determines media category ('image', 'video', or 'audio') from mimetype and extension.
 * Returns null if unsupported.
 */
const classifyFile = (mimetype, originalname) => {
  const ext = path.extname(originalname || '').toLowerCase();
  const mime = (mimetype || '').toLowerCase().split(';')[0].trim();

  if (IMAGE_MIMES.has(mime) && IMAGE_EXTS.has(ext)) return 'image';
  if (AUDIO_MIMES.has(mime) && AUDIO_EXTS.has(ext)) return 'audio';
  if (VIDEO_MIMES.has(mime) && VIDEO_EXTS.has(ext)) return 'video';

  // Fallback by extension for edge-case browser MIME strings
  if (mime.startsWith('image/') && IMAGE_EXTS.has(ext)) return 'image';
  if (mime.startsWith('audio/') && AUDIO_EXTS.has(ext)) return 'audio';
  if (mime.startsWith('video/') && VIDEO_EXTS.has(ext)) return 'video';
  return null;
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const fileFilter = (req, file, cb) => {
  const category = classifyFile(file.mimetype, file.originalname);
  if (!category) {
    const err = new Error(
      `Unsupported file type (${file.originalname}). Allowed: JPG, PNG, WEBP, GIF, MP4, WEBM, MP3, WAV, M4A, OGG.`
    );
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: SIZE_LIMITS.video, // Upper bound (50 MB); exact per-type limits checked in validateCategorySizes
    files: 10,
  },
});

/**
 * Deletes an array of attachment URLs (e.g. '/uploads/123.png') from disk safely.
 */
const deleteFilesByUrls = (urls = []) => {
  urls.forEach((url) => {
    if (typeof url !== 'string' || !url.startsWith('/uploads/')) return;
    const safeName = path.basename(url);
    const fullPath = path.join(UPLOADS_DIR, safeName);
    fs.unlink(fullPath, () => {});
  });
};

module.exports = {
  UPLOADS_DIR,
  SIZE_LIMITS,
  classifyFile,
  upload,
  deleteFilesByUrls,
};
