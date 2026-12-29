import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  idParamSchema,
  supplierCreateSchema,
  supplierUpdateSchema,
} from '../validators/schemas.js';
import {
  createSupplier,
  deleteSupplier,
  getSupplierById,
  listSuppliers,
  updateSupplier,
} from '../services/supplierService.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const suppliers = await listSuppliers(req.supabase, req.query);
    return sendSuccess(res, { suppliers });
  })
);

router.post(
  '/',
  validate(supplierCreateSchema),
  asyncHandler(async (req, res) => {
    const supplier = await createSupplier(req.supabase, req.user.id, req.body);
    return sendSuccess(res, { supplier }, 201);
  })
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await getSupplierById(req.supabase, req.params.id);
    return sendSuccess(res, result);
  })
);

router.put(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(supplierUpdateSchema),
  asyncHandler(async (req, res) => {
    const supplier = await updateSupplier(req.supabase, req.params.id, req.body);
    return sendSuccess(res, { supplier });
  })
);

router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await deleteSupplier(req.supabase, req.params.id);
    return sendSuccess(res, result);
  })
);

export default router;
