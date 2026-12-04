const crypto = require('crypto');
const Razorpay = require('razorpay');
const config = require('../config/env');

function isRazorpayConfigured() {
  return Boolean(
    config.razorpayKeyId &&
      config.razorpayKeySecret &&
      !config.razorpayKeyId.startsWith('your_')
  );
}

let cachedClient = null;
function getRazorpayClient() {
  if (!isRazorpayConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new Razorpay({
      key_id: config.razorpayKeyId,
      key_secret: config.razorpayKeySecret,
    });
  }
  return cachedClient;
}

async function createRazorpayOrder({ amountInSmallestUnit, currency = 'USD', receipt, notes = {} }) {
  const client = getRazorpayClient();
  if (!client) return null;
  return client.orders.create({
    amount: Math.round(amountInSmallestUnit),
    currency: String(currency || 'USD').toUpperCase(),
    receipt: String(receipt).slice(0, 40),
    notes,
  });
}

function safeTimingEqualHex(expectedHex, providedHex) {
  if (!expectedHex || !providedHex) return false;
  const a = Buffer.from(String(expectedHex), 'utf8');
  const b = Buffer.from(String(providedHex), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyPaymentSignature({ orderId, paymentId, signature, secret = config.razorpayKeySecret }) {
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeTimingEqualHex(expected, signature);
}

function verifyWebhookSignature({ rawBody, signature, secret = config.razorpayWebhookSecret }) {
  if (!secret || !rawBody || !signature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  return safeTimingEqualHex(expected, signature);
}

async function createRazorpayRefund({ paymentId, amountInSmallestUnit, notes = {} }) {
  const client = getRazorpayClient();
  if (!client || !paymentId) return null;
  return client.payments.refund(paymentId, {
    ...(amountInSmallestUnit ? { amount: Math.round(amountInSmallestUnit) } : {}),
    notes,
  });
}

module.exports = {
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  createRazorpayRefund,
};
