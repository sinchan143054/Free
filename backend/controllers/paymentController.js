const crypto = require('crypto');
const Transaction = require('../models/Transaction');
const Project = require('../models/Project');
const Service = require('../models/Service');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../services/auditService');
const { createNotification } = require('../services/notificationService');
const {
  isRazorpayConfigured,
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  createRazorpayRefund,
} = require('../services/razorpayService');

const PLATFORM_FEE_PERCENT = 10;

function buildInvoiceNumber() {
  return `INV-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;
}

const getPaymentSummary = asyncHandler(async (req, res) => {
  const filter =
    req.user.role === 'admin'
      ? {}
      : { $or: [{ clientId: req.user._id }, { freelancerId: req.user._id }] };

  const transactions = await Transaction.find(filter)
    .populate('clientId', 'name companyName email')
    .populate('freelancerId', 'name email')
    .populate('projectId', 'title status')
    .populate('serviceId', 'title')
    .sort({ createdAt: -1 })
    .lean();

  let totalGross = 0;
  let totalFees = 0;
  let totalNet = 0;
  let releasedTotal = 0;

  for (const tx of transactions) {
    if (tx.status !== 'refunded') {
      totalGross += tx.grossAmount;
      totalFees += tx.platformFeeAmount;
      totalNet += tx.netFreelancerAmount;
    }
    if (tx.status === 'released') {
      releasedTotal += tx.netFreelancerAmount;
    }
  }

  const razorpayReady = isRazorpayConfigured();

  res.status(200).json({
    success: true,
    gatewayStatus: razorpayReady ? 'razorpay_configured' : 'provider_ready_unconnected',
    razorpayKeyId: razorpayReady ? config.razorpayKeyId : '',
    gatewayMessage: razorpayReady
      ? 'Razorpay gateway is configured. Orders require server-side signature or webhook verification before escrow release.'
      : 'Payment architecture is provider-ready (Razorpay orders, HMAC signature verification, webhooks, and invoices). Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in backend/.env to process live payments.',
    summary: {
      totalTransactions: transactions.length,
      totalGross,
      totalFees,
      totalNet,
      releasedTotal,
      platformFeePercent: PLATFORM_FEE_PERCENT,
    },
    transactions,
  });
});

const createPaymentIntent = asyncHandler(async (req, res) => {
  const {
    projectId = null,
    serviceId = null,
    serviceTier = '',
    milestoneId = null,
    currency = 'USD',
    idempotencyKey = '',
  } = req.body;

  const key =
    String(idempotencyKey || '').trim() ||
    `${req.user._id}-${projectId || serviceId}-${milestoneId || serviceTier || 'full'}`;

  const existing = await Transaction.findOne({ idempotencyKey: key });
  if (existing) {
    return res.status(200).json({
      success: true,
      idempotentReplay: true,
      message: 'Existing payment intent retrieved (idempotent).',
      transaction: existing,
    });
  }

  let freelancerId = null;
  let grossAmount = 0;
  let description = '';

  if (projectId) {
    const project = await Project.findById(projectId);
    if (!project) throw new AppError('Project not found.', 404);
    if (project.clientId.toString() !== req.user._id.toString()) {
      throw new AppError('Only the project client can initiate project payments.', 403);
    }
    if (!project.assignedFreelancerId) {
      throw new AppError('Assign a freelancer before creating a payment intent.', 400);
    }
    freelancerId = project.assignedFreelancerId;

    if (milestoneId) {
      const milestone = project.milestones.id(milestoneId);
      if (!milestone) throw new AppError('Milestone not found.', 404);
      grossAmount = milestone.amount;
      description = `Milestone "${milestone.title}" for ${project.title}`;
    } else {
      grossAmount = project.budget;
      description = `Project engagement: ${project.title}`;
    }
  } else if (serviceId) {
    const service = await Service.findById(serviceId);
    if (!service || service.status !== 'published') {
      throw new AppError('Service not found or unavailable.', 404);
    }
    if (service.freelancerId.toString() === req.user._id.toString()) {
      throw new AppError('You cannot order your own service.', 400);
    }
    const tierName = ['basic', 'standard', 'premium'].includes(serviceTier)
      ? serviceTier
      : 'basic';
    const pkg = service.packages?.[tierName];
    if (!pkg) {
      throw new AppError(`Selected ${tierName} package is not offered for this service.`, 400);
    }
    freelancerId = service.freelancerId;
    grossAmount = pkg.price;
    description = `Service (${tierName}): ${service.title}`;
  } else {
    throw new AppError('Either projectId or serviceId is required.', 400);
  }

  const invoiceNumber = buildInvoiceNumber();
  const platformFeeAmount = Number(((grossAmount * PLATFORM_FEE_PERCENT) / 100).toFixed(2));
  const netFreelancerAmount = Number((grossAmount - platformFeeAmount).toFixed(2));
  const normalizedCurrency = String(currency || 'USD').toUpperCase();

  let provider = 'gateway_unconfigured';
  let razorpayOrderId = '';
  let notes = 'Payment intent recorded; awaiting live Razorpay gateway configuration.';

  if (isRazorpayConfigured() && config.nodeEnv !== 'test') {
    const order = await createRazorpayOrder({
      amountInSmallestUnit: grossAmount * 100,
      currency: normalizedCurrency,
      receipt: invoiceNumber,
      notes: {
        invoiceNumber,
        clientId: req.user._id.toString(),
        freelancerId: freelancerId.toString(),
      },
    });
    if (order?.id) {
      provider = 'razorpay';
      razorpayOrderId = order.id;
      notes = `Razorpay order ${order.id} created; awaiting signature-verified capture.`;
    }
  }

  const transaction = await Transaction.create({
    invoiceNumber,
    idempotencyKey: key,
    clientId: req.user._id,
    freelancerId,
    projectId,
    serviceId,
    serviceTier: serviceId ? serviceTier || 'basic' : '',
    milestoneId,
    description,
    grossAmount,
    platformFeePercent: PLATFORM_FEE_PERCENT,
    platformFeeAmount,
    netFreelancerAmount,
    currency: normalizedCurrency,
    provider,
    providerReferenceId: razorpayOrderId,
    razorpayOrderId,
    status: 'pending_gateway',
    notes,
  });

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'payment_intent_created',
    entityType: 'Transaction',
    entityId: transaction._id,
    details: `${transaction.invoiceNumber} ($${grossAmount}, provider=${provider})`,
  });

  res.status(201).json({
    success: true,
    razorpayKeyId: provider === 'razorpay' ? config.razorpayKeyId : '',
    message:
      provider === 'razorpay'
        ? 'Razorpay order created. Complete checkout and verify signature to fund escrow.'
        : 'Invoice & payment intent created. No real charge occurred because Razorpay keys are not configured.',
    transaction,
  });
});

const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const {
    transactionId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;

  if (!transactionId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new AppError(
      'transactionId, razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
      400
    );
  }

  if (!isRazorpayConfigured()) {
    throw new AppError('Razorpay credentials are not configured on the server.', 503);
  }

  const tx = await Transaction.findById(transactionId);
  if (!tx) throw new AppError('Transaction not found.', 404);
  if (tx.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the paying client can verify this transaction.', 403);
  }
  if (tx.razorpayOrderId !== razorpay_order_id) {
    throw new AppError('Razorpay order ID does not match this transaction.', 400);
  }

  const valid = verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!valid) {
    await logAudit({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: 'razorpay_signature_failed',
      entityType: 'Transaction',
      entityId: tx._id,
      details: `Invalid signature for order ${razorpay_order_id}`,
    });
    throw new AppError('Payment signature verification failed.', 400);
  }

  tx.razorpayPaymentId = razorpay_payment_id;
  tx.razorpaySignatureVerified = true;
  tx.provider = 'razorpay';
  tx.providerReferenceId = razorpay_payment_id;
  tx.status = 'escrow_intent';
  tx.payoutStatus = 'pending';
  tx.notes = `Signature verified for Razorpay payment ${razorpay_payment_id}. Held in escrow pending release.`;
  await tx.save();

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'razorpay_payment_verified',
    entityType: 'Transaction',
    entityId: tx._id,
    details: `Verified payment ${razorpay_payment_id}`,
  });

  res.status(200).json({
    success: true,
    message: 'Payment signature verified and recorded in escrow.',
    transaction: tx,
  });
});

const releasePayout = asyncHandler(async (req, res) => {
  const tx = await Transaction.findById(req.params.id);
  if (!tx) throw new AppError('Transaction not found.', 404);

  const isClientOwner = tx.clientId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isClientOwner && !isAdmin) {
    throw new AppError('Only the paying client or an administrator can release payouts.', 403);
  }

  if (tx.status !== 'escrow_intent') {
    throw new AppError(
      'Payouts can only be released for signature-verified or webhook-captured escrow transactions.',
      400
    );
  }

  tx.status = 'released';
  tx.payoutStatus = 'released';
  tx.releasedAt = new Date();
  tx.notes = `Net payout ($${tx.netFreelancerAmount}) released by ${req.user.role}.`;
  await tx.save();

  await createNotification({
    recipientId: tx.freelancerId,
    title: 'Payout Released',
    message: `Payout of $${tx.netFreelancerAmount} for ${tx.invoiceNumber} has been marked released.`,
    type: 'account_notice',
    link: '/payments',
  });

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: 'payout_released',
    entityType: 'Transaction',
    entityId: tx._id,
    details: `${tx.invoiceNumber} net=$${tx.netFreelancerAmount}`,
  });

  res.status(200).json({
    success: true,
    message: 'Payout released to freelancer ledger.',
    transaction: tx,
  });
});

const requestRefund = asyncHandler(async (req, res) => {
  const tx = await Transaction.findById(req.params.id);
  if (!tx) throw new AppError('Transaction not found.', 404);
  if (tx.clientId.toString() !== req.user._id.toString()) {
    throw new AppError('Only the paying client can request a refund.', 403);
  }

  const reason = String(req.body.reason || 'Client requested refund review.').trim();

  if (tx.razorpayPaymentId && isRazorpayConfigured() && config.nodeEnv !== 'test') {
    const refund = await createRazorpayRefund({
      paymentId: tx.razorpayPaymentId,
      amountInSmallestUnit: tx.grossAmount * 100,
      notes: { reason, invoiceNumber: tx.invoiceNumber },
    });
    tx.status = 'refunded';
    tx.refundId = refund?.id || '';
    tx.notes = `Refund processed via Razorpay (${tx.refundId}): ${reason}`;
  } else {
    tx.status = 'refund_requested';
    tx.notes = reason;
  }

  await tx.save();

  await logAudit({
    actorId: req.user._id,
    actorRole: req.user.role,
    action: tx.status === 'refunded' ? 'razorpay_refund_processed' : 'refund_requested',
    entityType: 'Transaction',
    entityId: tx._id,
    details: tx.notes,
  });

  res.status(200).json({
    success: true,
    message:
      tx.status === 'refunded'
        ? 'Refund processed via Razorpay.'
        : 'Refund request recorded for review.',
    transaction: tx,
  });
});

const paymentWebhook = asyncHandler(async (req, res) => {
  if (!config.razorpayWebhookSecret || config.razorpayWebhookSecret.startsWith('your_')) {
    return res.status(501).json({
      success: false,
      message:
        'Razorpay webhook secret is not configured. Set RAZORPAY_WEBHOOK_SECRET in backend/.env.',
    });
  }

  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  const valid = verifyWebhookSignature({ rawBody, signature });

  if (!valid) {
    throw new AppError('Invalid Razorpay webhook signature.', 400);
  }

  const event = req.body?.event;
  const paymentEntity = req.body?.payload?.payment?.entity;
  const refundEntity = req.body?.payload?.refund?.entity;

  if (event === 'payment.captured' && paymentEntity?.order_id) {
    const tx = await Transaction.findOne({ razorpayOrderId: paymentEntity.order_id });
    if (tx && tx.status === 'pending_gateway') {
      tx.razorpayPaymentId = paymentEntity.id;
      tx.razorpaySignatureVerified = true;
      tx.status = 'escrow_intent';
      tx.payoutStatus = 'pending';
      tx.notes = `Webhook payment.captured verified (${paymentEntity.id}).`;
      await tx.save();
    }
  } else if (event === 'payment.failed' && paymentEntity?.order_id) {
    const tx = await Transaction.findOne({ razorpayOrderId: paymentEntity.order_id });
    if (tx && tx.status === 'pending_gateway') {
      tx.notes = `Webhook payment.failed: ${paymentEntity.error_description || 'Payment failed'}`;
      await tx.save();
    }
  } else if (event === 'refund.processed' && refundEntity?.payment_id) {
    const tx = await Transaction.findOne({ razorpayPaymentId: refundEntity.payment_id });
    if (tx) {
      tx.status = 'refunded';
      tx.refundId = refundEntity.id;
      tx.notes = `Webhook refund.processed (${refundEntity.id}).`;
      await tx.save();
    }
  }

  res.status(200).json({ success: true, received: true });
});

module.exports = {
  getPaymentSummary,
  createPaymentIntent,
  verifyRazorpayPayment,
  releasePayout,
  requestRefund,
  paymentWebhook,
};
