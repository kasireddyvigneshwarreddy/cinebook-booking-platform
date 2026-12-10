import { describe, expect, it } from 'vitest';
import { calculateDiscount, calculateFareBreakdown, roundCurrency } from './pricing.js';

describe('pricing boundary cases', () => {
  it('caps percentage discounts at the configured maximum', () => {
    expect(calculateDiscount(1000, { discountType: 'PERCENTAGE', discountValue: 50, maxDiscount: 150 })).toBe(150);
  });
  it('does not apply a coupon below its minimum order amount', () => {
    expect(calculateDiscount(499, { discountType: 'FIXED', discountValue: 100, minOrderAmount: 500 })).toBe(0);
  });
  it('never discounts more than the ticket subtotal', () => {
    expect(calculateDiscount(80, { discountType: 'FIXED', discountValue: 200 })).toBe(80);
  });
  it('rounds currency consistently around half-cent boundaries', () => {
    expect(roundCurrency(10.005)).toBe(10.01);
    expect(roundCurrency(10.004)).toBe(10);
  });
  it('returns a zero fare breakdown for empty or zero-priced seat lists', () => {
    expect(calculateFareBreakdown([]).totalAmount).toBe(0);
    expect(calculateFareBreakdown([0, 0]).ticketSubtotal).toBe(0);
  });
});