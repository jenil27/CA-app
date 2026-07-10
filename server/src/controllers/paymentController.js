const pool = require('../config/db');
const razorpay = require('../utils/razorpay');
const crypto = require('crypto');

async function createOrder(req, res) {
  const { courseId } = req.body;

  if (!courseId) {
    return res.status(400).json({ error: 'courseId is required' });
  }

  const courseResult = await pool.query(
    'SELECT id, price_in_paise FROM courses WHERE id = $1',
    [courseId]
  );
  const course = courseResult.rows[0];

  if (!course) {
    return res.status(404).json({ error: 'Course not found' });
  }

  // Already enrolled? Don't let them pay twice.
  const existingEnrollment = await pool.query(
    'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
    [req.user.id, courseId]
  );
  if (existingEnrollment.rows.length > 0) {
    return res.status(400).json({ error: 'You are already enrolled in this course' });
  }

  const razorpayOrder = await razorpay.orders.create({
    amount: course.price_in_paise,
    currency: 'INR',
    receipt: `course_${courseId}_user_${req.user.id}`.slice(0, 40),
  });

  const { rows } = await pool.query(
    `INSERT INTO payments (user_id, course_id, razorpay_order_id, amount_in_paise, status)
     VALUES ($1, $2, $3, $4, 'created')
     RETURNING id`,
    [req.user.id, courseId, razorpayOrder.id, course.price_in_paise]
  );

  res.status(201).json({
    orderId: razorpayOrder.id,
    amountInPaise: course.price_in_paise,
    currency: 'INR',
    keyId: process.env.RAZORPAY_KEY_ID,
    paymentRecordId: rows[0].id,
  });
}

// Shared by both the client-side verify fast-path and the webhook
// backstop. Safe to call twice for the same order — enrollments has a
// UNIQUE (user_id, course_id) constraint, and we check payment status
// before updating, so a duplicate call is a no-op rather than an error.
async function markPaidAndEnroll({ razorpayOrderId, razorpayPaymentId }) {
  const paymentResult = await pool.query(
    'SELECT id, user_id, course_id, status FROM payments WHERE razorpay_order_id = $1',
    [razorpayOrderId]
  );
  const payment = paymentResult.rows[0];

  if (!payment) {
    throw new Error(`No payment record found for order ${razorpayOrderId}`);
  }

  if (payment.status !== 'paid') {
    await pool.query(
      `UPDATE payments SET status = 'paid', razorpay_payment_id = $1, updated_at = now()
       WHERE id = $2`,
      [razorpayPaymentId, payment.id]
    );
  }

  await pool.query(
    `INSERT INTO enrollments (user_id, course_id, payment_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, course_id) DO NOTHING`,
    [payment.user_id, payment.course_id, payment.id]
  );
}

// Client-side fast path: browser gets a success callback from Razorpay
// checkout and calls this immediately so the student sees "enrolled"
// right away. The webhook (below) is the reliable backstop in case this
// call never happens (tab closed, network drop, etc).
async function verifyPayment(req, res) {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'razorpay_order_id, razorpay_payment_id and razorpay_signature are required' });
  }

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSignature !== razorpay_signature) {
    return res.status(400).json({ error: 'Invalid payment signature' });
  }

  await markPaidAndEnroll({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });

  res.json({ status: 'ok', enrolled: true });
}

// Server-to-server webhook — the reliable backstop. Mounted in index.js
// with express.raw() BEFORE the global JSON parser, because Razorpay's
// signature check needs the exact raw request body bytes, not a
// re-serialized JSON object.
async function handleWebhook(req, res) {
  console.log('DEBUG - webhook secret on server:', process.env.RAZORPAY_WEBHOOK_SECRET);
  const webhookSignature = req.headers['x-razorpay-signature'];
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(req.body) // raw Buffer, thanks to express.raw()
    .digest('hex');

  if (webhookSignature !== expectedSignature) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  const payload = JSON.parse(req.body.toString('utf8'));

  if (payload.event === 'payment.captured') {
    const paymentEntity = payload.payload.payment.entity;
    await markPaidAndEnroll({
      razorpayOrderId: paymentEntity.order_id,
      razorpayPaymentId: paymentEntity.id,
    });
  }

  // Razorpay just needs a 200 to know we received it — no body required.
  res.sendStatus(200);
}

module.exports = { createOrder, verifyPayment, handleWebhook };