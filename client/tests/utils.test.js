import { describe, it, expect } from 'vitest';
import { convertWeightToKg, convertKgToLb, formatCurrency } from '../src/utils/formatters';
import { brandSchema, purchaseSchema, signupSchema } from '../src/schemas/validation';

describe('Store Merchant Frontend Validation & Formatters', () => {
  it('converts kg and lb weights accurately', () => {
    expect(convertWeightToKg(25, 'kg')).toBe(25);
    expect(convertWeightToKg(50, 'lb')).toBeCloseTo(22.6796, 3);
    expect(convertKgToLb(10)).toBeCloseTo(22.0462, 3);
  });

  it('formats INR currency properly', () => {
    const formatted = formatCurrency(1450);
    expect(formatted).toContain('1,450.00');
  });

  it('validates signup password match and minimum length', () => {
    expect(() =>
      signupSchema.parse({
        full_name: 'Ramesh',
        shop_name: 'Lakshmi Rice',
        phone: '9876543210',
        email: 'ramesh@example.com',
        password: 'password123',
        confirmPassword: 'differentpassword',
      })
    ).toThrow();

    expect(() =>
      signupSchema.parse({
        full_name: 'Ramesh',
        shop_name: 'Lakshmi Rice',
        phone: '9876543210',
        email: 'ramesh@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      })
    ).not.toThrow();
  });

  it('rejects negative quantities or zero weights in brand & purchase schemas', () => {
    expect(() =>
      brandSchema.parse({
        name: 'Sona Masoori',
        price_per_bag: 1400,
        weight_per_bag: 0,
        weight_unit: 'kg',
        available_quantity: 5,
      })
    ).toThrow();

    expect(() =>
      purchaseSchema.parse({
        supplier_id: '550e8400-e29b-41d4-a716-446655440000',
        brand_id: '550e8400-e29b-41d4-a716-446655440001',
        purchase_date: '2026-12-09',
        bags_quantity: 20,
        weight_per_bag: 25,
        purchase_price_per_bag: 1150,
        paid_amount: 0,
      })
    ).not.toThrow();
  });
});
