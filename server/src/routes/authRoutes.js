import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  forgotPasswordSchema,
  loginSchema,
  profileUpdateSchema,
  registerSchema,
} from '../validators/schemas.js';
import {
  getUserProfile,
  loginUser,
  logoutUser,
  registerUser,
  sendForgotPassword,
  updateUserProfile,
} from '../services/authService.js';

const router = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts. Please wait a few minutes and try again.',
    },
  },
});

router.post(
  '/register',
  authRateLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await registerUser(req.body);
    return sendSuccess(res, result, 201);
  })
);

router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await loginUser(req.body);
    return sendSuccess(res, result);
  })
);

router.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await logoutUser(req.supabase);
    return sendSuccess(res, result);
  })
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validate(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await sendForgotPassword(req.body);
    return sendSuccess(res, result);
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getUserProfile(req.supabase, req.user);
    return sendSuccess(res, result);
  })
);

router.put(
  '/profile',
  requireAuth,
  validate(profileUpdateSchema),
  asyncHandler(async (req, res) => {
    const profile = await updateUserProfile(req.supabase, req.user, req.body);
    return sendSuccess(res, { profile });
  })
);

export default router;
