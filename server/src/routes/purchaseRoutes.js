import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  idParamSchema,
  purchaseCreateSchema,
  purchaseUpdateNotesSchema,
} from '../validators/schemas.js';
import {
  createPurchase,
  getPurchaseById,
  listPurchases,
  updatePurchaseNotes,
} from '../services/purchaseService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const purchases = await listPurchases(req.supabase, req.query);
    return sendSuccess(res, { purchases });
  })
);

router.post(
  '/',
  validate(purchaseCreateSchema),
  asyncHandler(async (req, res) => {
    const result = await createPurchase(req.supabase, req.user.id, req.body);
    return sendSuccess(res, {
      message: 'Purchase recorded and stock updated!',
      ...result,
    }, 201);
  })
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await getPurchaseById(req.supabase, req.params.id);
    return sendSuccess(res, result);
  })
);

router.put(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(purchaseUpdateNotesSchema),
  asyncHandler(async (req, res) => {
    const purchase = await updatePurchaseNotes(req.supabase, req.params.id, req.body.notes);
    return sendSuccess(res, { purchase });
  })
);

export default router;
