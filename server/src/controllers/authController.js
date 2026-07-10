const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { issueToken } = require('../utils/token');

const SALT_ROUNDS = 10;

async function register(req, res) {
  const { fullName, email, password, role } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'fullName, email and password are required' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const allowedRoles = ['student', 'faculty', 'admin'];
  const finalRole = allowedRoles.includes(role) ? role : 'student';

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, full_name, email, role, created_at`,
    [fullName, email, passwordHash, finalRole]
  );

  res.status(201).json({ user: rows[0] });
}

async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const { token, sessionId } = issueToken(user);

  // Overwriting active_session_id here is what silently logs out any
  // other device that was previously signed in as this user.
  await pool.query('UPDATE users SET active_session_id = $1, updated_at = now() WHERE id = $2', [
    sessionId,
    user.id,
  ]);

  res.json({
    token,
    user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role },
  });
}

async function logout(req, res) {
  await pool.query('UPDATE users SET active_session_id = NULL, updated_at = now() WHERE id = $1', [
    req.user.id,
  ]);
  res.json({ message: 'Logged out' });
}

async function me(req, res) {
  // requireAuth middleware already attached req.user after validating
  // the token AND checking it's still the active session.
  res.json({ user: req.user });
}

module.exports = { register, login, logout, me };
