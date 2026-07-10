const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

/**
 * Creates a new JWT for a user AND a fresh session id (jti).
 * The caller is responsible for saving `sessionId` as the user's
 * active_session_id in the database — that's what makes the
 * device-limit logic work.
 */
function issueToken(user) {
  const sessionId = uuidv4();

  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role,
      jti: sessionId,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );

  return { token, sessionId };
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = { issueToken, verifyToken };
