const express = require('express');
const { createOrder, verifyPayment } = require('../controllers/paymentController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

router.post('/create-order', requireAuth, wrap(createOrder));
router.post('/verify', requireAuth, wrap(verifyPayment));

module.exports = router;