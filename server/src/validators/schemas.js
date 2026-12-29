import { z } from 'zod';

export const uuidSchema = z.string().uuid('Invalid identifier format');

export const idParamSchema = z.object({
  id: uuidSchema,
});

// Auth schemas
export const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password is too long'),
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  shop_name: z.string().trim().min(2, 'Shop name is required').max(150),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,20}$/, 'Please enter a valid phone number')
    .optional()
    .or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  redirectTo: z.string().url().optional(),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  shop_name: z.string().trim().min(2, 'Shop name must be at least 2 characters').max(150),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,20}$/, 'Please enter a valid phone number')
    .optional()
    .or(z.literal('')),
});

// Brand schemas
export const brandCreateSchema = z.object({
  name: z.string().trim().min(2, 'Brand name must be at least 2 characters').max(120),
  price_per_bag: z.coerce
    .number()
    .finite('Price must be a valid number')
    .min(0, 'Price per bag cannot be negative'),
  weight_per_bag: z.coerce
    .number()
    .finite('Weight must be a valid number')
    .gt(0, 'Weight per bag must be greater than zero'),
  weight_unit: z.enum(['kg', 'lb']).default('kg'),
  available_quantity: z.coerce
    .number()
    .int('Available quantity must be a whole number')
    .min(0, 'Available quantity cannot be negative')
    .default(0),
  sold_quantity: z.coerce
    .number()
    .int('Sold quantity must be a whole number')
    .min(0, 'Sold quantity cannot be negative')
    .default(0),
  low_stock_threshold: z.coerce
    .number()
    .int('Low-stock threshold must be a whole number')
    .min(0, 'Low-stock threshold cannot be negative')
    .default(10),
  description: z.string().trim().max(500).optional().or(z.literal('')),
});

export const brandUpdateSchema = brandCreateSchema.partial();

export const priceUpdateSchema = z.object({
  price_per_bag: z.coerce
    .number()
    .finite('Price must be a valid number')
    .min(0, 'Price cannot be negative'),
});

export const bulkPriceUpdateSchema = z.object({
  percentage: z.coerce
    .number()
    .finite('Percentage must be a valid number')
    .min(-90, 'Percentage decrease cannot exceed 90%')
    .max(500, 'Percentage increase cannot exceed 500%'),
  brand_ids: z.array(uuidSchema).optional(),
});

// Stock schemas
export const stockActionSchema = z.object({
  brand_id: uuidSchema,
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .positive('Quantity must be greater than zero'),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

export const stockAdjustmentSchema = z.object({
  brand_id: uuidSchema,
  new_quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(0, 'Stock quantity cannot be negative'),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

// Supplier schemas
export const supplierCreateSchema = z.object({
  supplier_name: z.string().trim().min(2, 'Supplier name is required').max(120),
  business_name: z.string().trim().max(150).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,20}$/, 'Please enter a valid phone number'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  gst_number: z
    .string()
    .trim()
    .max(20, 'GST number is too long')
    .optional()
    .or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const supplierUpdateSchema = supplierCreateSchema.partial();

// Purchase schemas
export const purchaseCreateSchema = z.object({
  supplier_id: uuidSchema,
  brand_id: uuidSchema,
  purchase_date: z.string().datetime({ offset: true }).optional().or(z.string().min(8).optional()),
  bags_quantity: z.coerce
    .number()
    .int('Number of bags must be a whole number')
    .positive('Number of bags must be greater than zero'),
  weight_per_bag: z.coerce
    .number()
    .finite()
    .gt(0, 'Weight per bag must be greater than zero'),
  purchase_price_per_bag: z.coerce
    .number()
    .finite()
    .min(0, 'Purchase price per bag cannot be negative'),
  paid_amount: z.coerce
    .number()
    .finite()
    .min(0, 'Paid amount cannot be negative')
    .default(0),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const purchaseUpdateNotesSchema = z.object({
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

// Payment schemas
export const createPaymentOrderSchema = z.object({
  supplier_id: uuidSchema,
  purchase_id: uuidSchema,
  amount: z.coerce
    .number()
    .finite()
    .gt(0, 'Payment amount must be greater than zero'),
  payment_method: z.enum(['UPI', 'Bank Transfer', 'Cash', 'Other']),
  payment_app: z.string().trim().max(60).optional().or(z.literal('')),
  idempotency_key: z.string().trim().min(8).max(120).optional(),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

export const verifyPaymentSchema = z.object({
  payment_id: uuidSchema,
  razorpay_order_id: z.string().trim().min(1, 'Gateway order ID is required'),
  razorpay_payment_id: z.string().trim().min(1, 'Gateway payment ID is required'),
  razorpay_signature: z.string().trim().min(1, 'Gateway signature is required'),
});

export const recordOfflinePaymentSchema = z.object({
  supplier_id: uuidSchema,
  purchase_id: uuidSchema,
  amount: z.coerce
    .number()
    .finite()
    .gt(0, 'Payment amount must be greater than zero'),
  payment_method: z.enum(['Cash', 'Bank Transfer', 'Other']),
  transaction_reference: z.string().trim().max(120).optional().or(z.literal('')),
  idempotency_key: z.string().trim().min(8).max(120).optional(),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

export const markPaymentCancelledSchema = z.object({
  payment_id: uuidSchema,
  status: z.enum(['cancelled', 'failed']),
  reason: z.string().trim().max(250).optional(),
});
