import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import { stockActionSchema, stockAdjustmentSchema } from '../validators/schemas.js';
import {
  adjustStock,
  listBrands,
  listStockTransactions,
  recordSale,
  restockBrand,
} from '../services/inventoryService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const stock = await listBrands(req.supabase, req.query);
    return sendSuccess(res, { stock });
  })
);

router.post(
  '/restock',
  validate(stockActionSchema),
  asyncHandler(async (req, res) => {
    const result = await restockBrand(req.supabase, req.user.id, req.body);
    return sendSuccess(res, {
      message: 'Great! Your stock is updated.',
      ...result,
    });
  })
);

router.post(
  '/sale',
  validate(stockActionSchema),
  asyncHandler(async (req, res) => {
    const result = await recordSale(req.supabase, req.user.id, req.body);
    return sendSuccess(res, {
      message: 'Great! Sale recorded and stock updated.',
      ...result,
    });
  })
);

router.post(
  '/adjust',
  validate(stockAdjustmentSchema),
  asyncHandler(async (req, res) => {
    const result = await adjustStock(req.supabase, req.user.id, req.body);
    return sendSuccess(res, {
      message: 'Stock quantity adjusted successfully.',
      ...result,
    });
  })
);

router.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const transactions = await listStockTransactions(req.supabase, req.query);
    return sendSuccess(res, { transactions });
  })
);

export default router;
