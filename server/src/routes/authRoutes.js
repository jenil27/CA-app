const express = require('express');
const { register, login, logout, me } = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// Wrap async handlers so thrown errors reach Express's error handler
// instead of crashing the process silently.
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

router.post('/register', wrap(register));
router.post('/login', wrap(login));
router.post('/logout', requireAuth, wrap(logout));
router.get('/me', requireAuth, wrap(me));

module.exports = router;
