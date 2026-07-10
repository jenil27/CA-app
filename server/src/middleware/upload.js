const multer = require('multer');
const path = require('path');
 
const VIDEO_STORAGE_DIR = process.env.VIDEO_STORAGE_DIR || path.join(__dirname, '../../uploads/videos');
 
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, VIDEO_STORAGE_DIR),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname.replace(/\s+/g, '-')}`;
    cb(null, uniqueName);
  },
});
 
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2GB cap, adjust as needed
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('video/')) {
      return cb(new Error('Only video files are allowed'));
    }
    cb(null, true);
  },
});
 
module.exports = upload;