require('dotenv').config();
const quizRoutes = require('./routes/quizRoutes');
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const courseRoutes = require('./routes/courseRoutes');
const videoRoutes = require('./routes/videoRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const { handleWebhook } = require('./controllers/paymentController');

const app = express();

app.use(cors());

// IMPORTANT: the Razorpay webhook needs the raw, unparsed request body
// to verify its signature (see paymentController.js). It must be
// mounted with express.raw() BEFORE the global express.json() below —
// once express.json() runs, the raw body is gone. Every other route in
// this app receives parsed JSON as usual.
app.post(
  '/api/payments/webhook',
  express.raw({ type: 'application/json' }),
  (req, res, next) => handleWebhook(req, res).catch(next)
);

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api', quizRoutes);

// Centralized error handler — every route above is wrapped so async
// errors land here instead of crashing the server or hanging silently.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});