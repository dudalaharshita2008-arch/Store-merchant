import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import { idParamSchema } from '../validators/schemas.js';
import { listNotifications, markNotificationRead } from '../services/reportService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await listNotifications(req.supabase);
    return sendSuccess(res, data);
  })
);

router.patch(
  '/:id/read',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const notification = await markNotificationRead(req.supabase, req.params.id);
    return sendSuccess(res, { notification });
  })
);

export default router;
