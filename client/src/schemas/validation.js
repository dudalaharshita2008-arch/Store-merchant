import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const signupSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Please enter your full name'),
    shop_name: z.string().trim().min(2, 'Please enter your rice shop name'),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{7,20}$/, 'Please enter a valid phone number')
      .optional()
      .or(z.literal('')),
    email: z.string().trim().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long')
      .max(128, 'Password is too long'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters long'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const brandSchema = z.object({
  name: z.string().trim().min(2, 'Brand name must be at least 2 characters'),
  price_per_bag: z.coerce
    .number({ invalid_type_error: 'Enter a valid price' })
    .min(0, 'Price cannot be negative'),
  weight_per_bag: z.coerce
    .number({ invalid_type_error: 'Enter a valid weight' })
    .gt(0, 'Weight per bag must be greater than zero'),
  weight_unit: z.enum(['kg', 'lb']),
  available_quantity: z.coerce
    .number({ invalid_type_error: 'Enter a whole number' })
    .int('Available bags must be a whole number')
    .min(0, 'Available bags cannot be negative'),
  sold_quantity: z.coerce
    .number({ invalid_type_error: 'Enter a whole number' })
    .int('Sold bags must be a whole number')
    .min(0, 'Sold bags cannot be negative')
    .default(0),
  low_stock_threshold: z.coerce
    .number({ invalid_type_error: 'Enter a whole number' })
    .int('Threshold must be a whole number')
    .min(0, 'Threshold cannot be negative')
    .default(10),
  description: z.string().trim().max(500).optional().or(z.literal('')),
});

export const supplierSchema = z.object({
  supplier_name: z.string().trim().min(2, 'Supplier name is required'),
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
  gst_number: z.string().trim().max(20).optional().or(z.literal('')),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export const purchaseSchema = z.object({
  supplier_id: z.string().uuid('Please select a supplier'),
  brand_id: z.string().uuid('Please select a rice brand'),
  purchase_date: z.string().min(1, 'Purchase date is required'),
  bags_quantity: z.coerce
    .number({ invalid_type_error: 'Enter bag count' })
    .int('Bags must be a whole number')
    .positive('Bags purchased must be greater than zero'),
  weight_per_bag: z.coerce
    .number({ invalid_type_error: 'Enter bag weight' })
    .gt(0, 'Weight per bag must be greater than zero'),
  purchase_price_per_bag: z.coerce
    .number({ invalid_type_error: 'Enter purchase price' })
    .min(0, 'Purchase price cannot be negative'),
  paid_amount: z.coerce
    .number({ invalid_type_error: 'Enter paid amount' })
    .min(0, 'Paid amount cannot be negative')
    .default(0),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});
