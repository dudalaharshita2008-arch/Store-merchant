import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  brandCreateSchema,
  brandUpdateSchema,
  bulkPriceUpdateSchema,
  idParamSchema,
  priceUpdateSchema,
} from '../validators/schemas.js';
import {
  bulkUpdatePrices,
  createBrand,
  deleteBrand,
  getBrandById,
  listBrands,
  listPriceHistory,
  updateBrand,
  updateBrandPrice,
} from '../services/inventoryService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const brands = await listBrands(req.supabase, req.query);
    return sendSuccess(res, { brands });
  })
);

router.get(
  '/price-history',
  asyncHandler(async (req, res) => {
    const history = await listPriceHistory(req.supabase, req.query.brand_id || null);
    return sendSuccess(res, { history });
  })
);

router.post(
  '/bulk-price',
  validate(bulkPriceUpdateSchema),
  asyncHandler(async (req, res) => {
    const brands = await bulkUpdatePrices(req.supabase, req.user.id, req.body);
    return sendSuccess(res, {
      message: 'Prices updated across selected brands.',
      brands,
    });
  })
);

router.post(
  '/',
  validate(brandCreateSchema),
  asyncHandler(async (req, res) => {
    const brand = await createBrand(req.supabase, req.user.id, req.body);
    return sendSuccess(res, { brand }, 201);
  })
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await getBrandById(req.supabase, req.params.id);
    return sendSuccess(res, result);
  })
);

router.put(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(brandUpdateSchema),
  asyncHandler(async (req, res) => {
    const brand = await updateBrand(req.supabase, req.user.id, req.params.id, req.body);
    return sendSuccess(res, { brand });
  })
);

router.patch(
  '/:id/price',
  validate(idParamSchema, 'params'),
  validate(priceUpdateSchema),
  asyncHandler(async (req, res) => {
    const brand = await updateBrandPrice(req.supabase, req.user.id, req.params.id, req.body.price_per_bag);
    return sendSuccess(res, { brand });
  })
);

router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await deleteBrand(req.supabase, req.params.id);
    return sendSuccess(res, result);
  })
);

export default router;
