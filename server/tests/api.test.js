import { describe, it, expect } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { createApp } from '../src/app.js';
import { verifyHmacSignature, formatPaymentResponse } from '../src/services/paymentService.js';
import { computeStockStatus, enrichBrand } from '../src/services/inventoryService.js';
import {
  brandCreateSchema,
  createPaymentOrderSchema,
  purchaseCreateSchema,
  stockActionSchema,
} from '../src/validators/schemas.js';

describe('Store Merchant Backend API & Domain Logic', () => {
  const app = createApp();

  it('GET /api/health returns service status without leaking secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('Store Merchant API');
    expect(res.body).not.toHaveProperty('razorpayKeySecret');
    expect(res.body).not.toHaveProperty('razorpayWebhookSecret');
    expect(res.body).not.toHaveProperty('supabaseServiceRoleKey');
    expect(res.body.paymentGateway).not.toHaveProperty('keySecret');
  });

  it('rejects Razorpay webhook requests with missing or invalid signature', async () => {
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_signature')
      .send(JSON.stringify({ event: 'payment.captured' }));

    expect([401, 503]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });

  it('allows CORS for localhost:5173 and localhost:5174 and blocks unknown origins', async () => {
    for (const origin of ['http://localhost:5173', 'http://localhost:5174']) {
      const preflight = await request(app)
        .options('/api/health')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'Authorization,Content-Type');
      expect(preflight.status).toBe(204);
      expect(preflight.headers['access-control-allow-origin']).toBe(origin);
      expect(preflight.headers['access-control-allow-credentials']).toBe('true');

      const res = await request(app).get('/api/health').set('Origin', origin);
      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(origin);
    }

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');
    expect(blocked.status).toBe(403);
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const protectedEndpoints = [
      ['get', '/api/brands'],
      ['get', '/api/stock'],
      ['get', '/api/suppliers'],
      ['get', '/api/purchases'],
      ['get', '/api/supplier-payments'],
      ['get', '/api/transactions'],
      ['get', '/api/reports/dashboard'],
      ['get', '/api/notifications'],
    ];

    for (const [method, url] of protectedEndpoints) {
      const res = await request(app)[method](url);
      expect([401, 503]).toContain(res.status);
      expect(res.body.success).toBe(false);
    }
  });

  it('verifies HMAC signatures accurately with timing-safe comparison', () => {
    const secret = 'test_secret_123';
    const payload = 'order_ABC|pay_XYZ';
    const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifyHmacSignature(payload, validSig, secret)).toBe(true);
    expect(verifyHmacSignature(payload, 'invalid_signature', secret)).toBe(false);
    expect(verifyHmacSignature(payload, validSig, 'wrong_secret')).toBe(false);
  });

  it('enriches brand weights and stock status accurately', () => {
    const inStock = enrichBrand({
      id: '1',
      name: 'Sona Masoori',
      price_per_bag: 1450,
      weight_per_bag: 25,
      weight_unit: 'kg',
      available_quantity: 20,
      sold_quantity: 5,
      low_stock_threshold: 10,
    });
    expect(inStock.stock_status).toBe('In Stock');
    expect(inStock.total_weight).toBe(500);
    expect(inStock.total_weight_kg).toBe(500);
    expect(inStock.stock_value).toBe(29000);

    expect(computeStockStatus({ available_quantity: 5, low_stock_threshold: 10 })).toBe('Low Stock');
    expect(computeStockStatus({ available_quantity: 0, low_stock_threshold: 10 })).toBe('Out of Stock');

    const lbBrand = enrichBrand({
      id: '2',
      name: 'Basmati',
      price_per_bag: 2000,
      weight_per_bag: 50,
      weight_unit: 'lb',
      available_quantity: 2,
      sold_quantity: 0,
      low_stock_threshold: 5,
    });
    expect(lbBrand.total_weight).toBe(100);
    expect(lbBrand.total_weight_kg).toBeCloseTo(45.359, 2);
  });

  it('validates Zod schemas for brands, stock, purchases, and payments', () => {
    expect(() =>
      brandCreateSchema.parse({
        name: 'Basmati Gold',
        price_per_bag: -10,
        weight_per_bag: 25,
        weight_unit: 'kg',
      })
    ).toThrow();

    expect(() =>
      stockActionSchema.parse({
        brand_id: 'not-a-uuid',
        quantity: 0,
      })
    ).toThrow();

    expect(() =>
      purchaseCreateSchema.parse({
        supplier_id: '550e8400-e29b-41d4-a716-446655440000',
        brand_id: '550e8400-e29b-41d4-a716-446655440001',
        bags_quantity: 10,
        weight_per_bag: 25,
        purchase_price_per_bag: 1200,
        paid_amount: 5000,
      })
    ).not.toThrow();

    expect(() =>
      createPaymentOrderSchema.parse({
        supplier_id: '550e8400-e29b-41d4-a716-446655440000',
        purchase_id: '550e8400-e29b-41d4-a716-446655440001',
        amount: 0,
        payment_method: 'UPI',
      })
    ).toThrow();
  });

  it('formats payment response JSON consistently', () => {
    const formatted = formatPaymentResponse({
      id: 'pay-uuid',
      supplier_id: 'sup-uuid',
      purchase_id: 'pur-uuid',
      amount: 5000,
      currency: 'INR',
      payment_method: 'UPI',
      payment_app: 'PhonePe',
      payment_status: 'successful',
      transaction_reference: 'UTR123456',
      payment_date: '2026-12-09T10:00:00Z',
    });

    expect(formatted.success).toBe(true);
    expect(formatted.payment.status).toBe('successful');
    expect(formatted.payment.payment_app).toBe('PhonePe');
    expect(formatted.payment.amount).toBe(5000);
  });
});
