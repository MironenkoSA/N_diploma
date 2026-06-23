const multer = require('multer');
const path   = require('path');
const fs     = require('fs');
const { v4: uuidv4 } = require('uuid');

const UPLOAD_DIR = process.env.UPLOAD_DIR || '/uploads';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const isHeif = /\.(heif|heic)$/i.test(file.originalname);
    const ext    = isHeif ? '.jpg' : path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  }
});

// ── Image filter ──────────────────────────────────────
const IMAGE_MIME = ['image/jpeg','image/jpg','image/png','image/webp',
                    'image/heic','image/heif','image/heic-sequence','image/heif-sequence'];
const IMAGE_EXT  = ['.jpg','.jpeg','.png','.webp','.heif','.heic'];

const imageFilter = (req, file, cb) => {
  const ext  = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype.toLowerCase();
  IMAGE_EXT.includes(ext) || IMAGE_MIME.includes(mime)
    ? cb(null, true)
    : cb(new Error('Разрешены только изображения: JPG, PNG, HEIF/HEIC'));
};

// ── Video filter ──────────────────────────────────────
const VIDEO_MIME = ['video/mp4','video/quicktime','video/x-msvideo',
                    'video/webm','video/x-matroska','video/mpeg'];
const VIDEO_EXT  = ['.mp4','.mov','.avi','.webm','.mkv','.mpeg','.mpg'];

const videoFilter = (req, file, cb) => {
  const ext  = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype.toLowerCase();
  VIDEO_EXT.includes(ext) || VIDEO_MIME.includes(mime)
    ? cb(null, true)
    : cb(new Error('Разрешены только видеофайлы: MP4, MOV, AVI, WebM, MKV'));
};

const upload      = multer({ storage, fileFilter: imageFilter, limits: { fileSize: 5  * 1024 * 1024, files: 10 } });
const uploadVideo = multer({ storage, fileFilter: videoFilter, limits: { fileSize: 50 * 1024 * 1024, files: 1  } });

module.exports = { upload, uploadVideo };
