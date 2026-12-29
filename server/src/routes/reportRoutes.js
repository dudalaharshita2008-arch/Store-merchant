import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  getDashboardSummary,
  getInventoryReport,
  getPurchaseReport,
  getSalesReport,
  getSupplierBalanceReport,
  globalSearch,
} from '../services/reportService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const summary = await getDashboardSummary(req.supabase);
    return sendSuccess(res, summary);
  })
);

router.get(
  '/sales',
  asyncHandler(async (req, res) => {
    const report = await getSalesReport(req.supabase, req.query);
    return sendSuccess(res, report);
  })
);

router.get(
  '/purchases',
  asyncHandler(async (req, res) => {
    const report = await getPurchaseReport(req.supabase, req.query);
    return sendSuccess(res, report);
  })
);

router.get(
  '/supplier-balances',
  asyncHandler(async (req, res) => {
    const report = await getSupplierBalanceReport(req.supabase);
    return sendSuccess(res, report);
  })
);

router.get(
  '/inventory',
  asyncHandler(async (req, res) => {
    const report = await getInventoryReport(req.supabase);
    return sendSuccess(res, report);
  })
);

router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const results = await globalSearch(req.supabase, req.query.q);
    return sendSuccess(res, { results });
  })
);

export default router;
