import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import { getPaymentGatewayStatus } from '../config/paymentGateway.js';
import {
  createPaymentOrderSchema,
  idParamSchema,
  markPaymentCancelledSchema,
  recordOfflinePaymentSchema,
  verifyPaymentSchema,
} from '../validators/schemas.js';
import {
  createPaymentOrder,
  formatPaymentResponse,
  getPaymentById,
  listPayments,
  markPaymentCancelledOrFailed,
  processRazorpayWebhook,
  recordOfflinePayment,
  verifyGatewayPayment,
} from '../services/paymentService.js';

const paymentRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many payment requests. Please wait a moment and try again.',
    },
  },
});

export const supplierPaymentRouter = Router();
supplierPaymentRouter.use(requireAuth);

supplierPaymentRouter.get(
  '/config',
  asyncHandler(async (_req, res) => {
    return sendSuccess(res, { gateway: getPaymentGatewayStatus() });
  })
);

supplierPaymentRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const payments = await listPayments(req.supabase, req.query);
    return sendSuccess(res, { payments });
  })
);

supplierPaymentRouter.get(
  '/status/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const payment = await getPaymentById(req.supabase, req.params.id);
    return res.json(formatPaymentResponse(payment));
  })
);

supplierPaymentRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const payment = await getPaymentById(req.supabase, req.params.id);
    return sendSuccess(res, { payment });
  })
);

supplierPaymentRouter.post(
  '/create-order',
  paymentRateLimiter,
  validate(createPaymentOrderSchema),
  asyncHandler(async (req, res) => {
    const result = await createPaymentOrder(req.supabase, req.user.id, req.body);
    return sendSuccess(res, result, 201);
  })
);

supplierPaymentRouter.post(
  '/verify',
  paymentRateLimiter,
  validate(verifyPaymentSchema),
  asyncHandler(async (req, res) => {
    const result = await verifyGatewayPayment(req.supabase, req.user.id, req.body);
    return res.json(result);
  })
);

supplierPaymentRouter.post(
  '/record-offline',
  paymentRateLimiter,
  validate(recordOfflinePaymentSchema),
  asyncHandler(async (req, res) => {
    const result = await recordOfflinePayment(req.supabase, req.user.id, req.body);
    return res.status(201).json(result);
  })
);

supplierPaymentRouter.post(
  '/cancel',
  validate(markPaymentCancelledSchema),
  asyncHandler(async (req, res) => {
    const result = await markPaymentCancelledOrFailed(req.supabase, req.user.id, req.body);
    return res.json(result);
  })
);

export const paymentGatewayRouter = Router();

paymentGatewayRouter.get(
  '/config',
  requireAuth,
  asyncHandler(async (_req, res) => {
    return sendSuccess(res, { gateway: getPaymentGatewayStatus() });
  })
);

paymentGatewayRouter.post(
  '/create-order',
  requireAuth,
  paymentRateLimiter,
  validate(createPaymentOrderSchema),
  asyncHandler(async (req, res) => {
    const result = await createPaymentOrder(req.supabase, req.user.id, req.body);
    return sendSuccess(res, result, 201);
  })
);

paymentGatewayRouter.post(
  '/verify',
  requireAuth,
  paymentRateLimiter,
  validate(verifyPaymentSchema),
  asyncHandler(async (req, res) => {
    const result = await verifyGatewayPayment(req.supabase, req.user.id, req.body);
    return res.json(result);
  })
);

export const webhookHandler = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const eventId = req.headers['x-razorpay-event-id'];
  const result = await processRazorpayWebhook({
    rawBody: req.body,
    signature,
    eventId,
  });
  return sendSuccess(res, result);
});
