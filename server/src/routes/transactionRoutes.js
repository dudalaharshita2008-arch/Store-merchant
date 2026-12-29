import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import { idParamSchema } from '../validators/schemas.js';
import { getTransactionById, listAllTransactions } from '../services/reportService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const transactions = await listAllTransactions(req.supabase, req.query);
    return sendSuccess(res, { transactions });
  })
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const transaction = await getTransactionById(req.supabase, req.params.id);
    return sendSuccess(res, { transaction });
  })
);

export default router;
