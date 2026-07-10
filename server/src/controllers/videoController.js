const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { issueVideoAccessToken, verifyVideoAccessToken, VIDEO_TOKEN_TTL_SECONDS } = require('../utils/videoAccessToken');

// In production this directory would be a private S3 bucket instead of
// local disk, and storage_key would be an S3 object key. For the MVP
// this local-disk version proves the exact same access-control logic —
// swapping the storage backend later doesn't change anything below.
const VIDEO_STORAGE_DIR = process.env.VIDEO_STORAGE_DIR || path.join(__dirname, '../../uploads/videos');

async function requestAccess(req, res) {
  const { videoId } = req.params;

  const videoResult = await pool.query('SELECT id, course_id FROM videos WHERE id = $1', [videoId]);
  const video = videoResult.rows[0];
  if (!video) {
    return res.status(404).json({ error: 'Video not found' });
  }

  const enrollmentResult = await pool.query(
    'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
    [req.user.id, video.course_id]
  );
  const courseResult = await pool.query('SELECT created_by FROM courses WHERE id = $1', [video.course_id]);
  const isCreator = courseResult.rows[0]?.created_by === req.user.id;
  const isEnrolled = enrollmentResult.rows.length > 0;

  if (!isEnrolled && !isCreator && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You are not enrolled in this course' });
  }

  const token = issueVideoAccessToken({ videoId, userId: req.user.id });

  res.json({
    streamUrl: `/api/videos/${videoId}/stream?token=${token}`,
    expiresInSeconds: VIDEO_TOKEN_TTL_SECONDS,
  });
}

async function streamVideo(req, res) {
  const { videoId } = req.params;
  const { token } = req.query;

  if (!token) {
    return res.status(401).json({ error: 'Missing access token' });
  }

  let payload;
  try {
    payload = verifyVideoAccessToken(token);
  } catch (err) {
    return res.status(401).json({ error: 'This video link has expired or is invalid' });
  }

  if (payload.videoId !== videoId) {
    return res.status(403).json({ error: 'Token does not match this video' });
  }

  const videoResult = await pool.query('SELECT storage_key FROM videos WHERE id = $1', [videoId]);
  const video = videoResult.rows[0];
  if (!video) {
    return res.status(404).json({ error: 'Video not found' });
  }

  const filePath = path.join(VIDEO_STORAGE_DIR, video.storage_key);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Video file not found on server' });
  }

  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': 'video/mp4',
    'Content-Length': stat.size,
  });
  fs.createReadStream(filePath).pipe(res);
}

module.exports = { requestAccess, streamVideo };