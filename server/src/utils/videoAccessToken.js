const jwt = require('jsonwebtoken');

// Deliberately a SEPARATE secret from login JWTs. If this one ever leaked,
// it should only be useful for a few minutes of video access — not for
// impersonating a login session, and vice versa.
const VIDEO_TOKEN_SECRET = process.env.VIDEO_TOKEN_SECRET || process.env.JWT_SECRET;
const VIDEO_TOKEN_TTL_SECONDS = 5 * 60; // 5 minutes — long enough to start playback, short enough that a copied link goes stale fast

function issueVideoAccessToken({ videoId, userId }) {
  return jwt.sign({ videoId, userId }, VIDEO_TOKEN_SECRET, {
    expiresIn: VIDEO_TOKEN_TTL_SECONDS,
  });
}

function verifyVideoAccessToken(token) {
  // Throws if expired or tampered with — caller handles the error.
  return jwt.verify(token, VIDEO_TOKEN_SECRET);
}

module.exports = { issueVideoAccessToken, verifyVideoAccessToken, VIDEO_TOKEN_TTL_SECONDS };