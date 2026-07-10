const pool = require('../config/db');
const { verifyToken } = require('../utils/token');

/**
 * This is where "device-limit login" actually gets enforced.
 *
 * A JWT alone can't be revoked once issued — that's a well-known
 * limitation of JWTs. So instead of trusting the token by itself,
 * every protected request also checks the token's session id (jti)
 * against users.active_session_id in the database.
 *
 * When someone logs in on a second device, login overwrites
 * active_session_id with a NEW value. The first device's token still
 * looks valid (signature checks out, not expired) but its jti no
 * longer matches what's in the DB — so this middleware rejects it.
 * That's the "logging in on device B logs out device A" behavior.
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const { rows } = await pool.query(
    'SELECT id, full_name, email, role, active_session_id FROM users WHERE id = $1',
    [payload.userId]
  );
  const user = rows[0];

  if (!user) {
    return res.status(401).json({ error: 'User no longer exists' });
  }

  if (user.active_session_id !== payload.jti) {
    return res.status(401).json({
      error: 'This session is no longer active — you logged in on another device',
    });
  }

  req.user = user;
  next();
}

/**
 * Use after requireAuth. Restricts a route to specific roles, e.g.
 * router.post('/courses', requireAuth, requireRole(['faculty', 'admin']), createCourse)
 */
function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    next();
  };
}

/**
 * Like requireAuth, but never blocks the request — it just attaches
 * req.user if a valid, currently-active token is present, and leaves
 * req.user undefined otherwise. Used for routes like "get course
 * details" that work for anonymous browsers but behave differently
 * for enrolled students.
 */
async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return next();
  }

  try {
    const payload = verifyToken(token);
    const { rows } = await pool.query(
      'SELECT id, full_name, email, role, active_session_id FROM users WHERE id = $1',
      [payload.userId]
    );
    const user = rows[0];
    if (user && user.active_session_id === payload.jti) {
      req.user = user;
    }
  } catch (err) {
    // Invalid/expired token on an optional route — just proceed as anonymous.
  }

  next();
}

module.exports = { requireAuth, requireRole, optionalAuth };