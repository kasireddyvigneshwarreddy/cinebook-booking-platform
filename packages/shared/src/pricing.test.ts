import { describe, expect, it } from 'vitest';
import { calculateDiscount, calculateFareBreakdown } from './pricing.js';

describe('pricing utilities', () => {
  it('computes fare breakdown with minimum convenience fee and GST', () => {
    const result = calculateFareBreakdown([150]);
    expect(result.ticketSubtotal).toBe(150);
    expect(result.convenienceFee).toBe(20);
    expect(result.gstAmount).toBe(3.6);
    expect(result.discountAmount).toBe(0);
    expect(result.totalAmount).toBe(173.6);
  });

  it('computes percentage convenience fee when above minimum threshold', () => {
    const result = calculateFareBreakdown([400, 400]);
    expect(result.ticketSubtotal).toBe(800);
    expect(result.convenienceFee).toBe(64);
    expect(result.gstAmount).toBe(11.52);
    expect(result.totalAmount).toBe(875.52);
  });

  it('applies capped percentage coupon when min order amount is met', () => {
    const result = calculateFareBreakdown([500, 500], {
      discountType: 'PERCENTAGE',
      discountValue: 20,
      maxDiscount: 150,
      minOrderAmount: 500,
    });
    expect(result.discountAmount).toBe(150);
    expect(result.totalAmount).toBe(944.4);
  });

  it('skips coupon when subtotal is below minimum order amount', () => {
    const discount = calculateDiscount(300, {
      discountType: 'FIXED',
      discountValue: 100,
      minOrderAmount: 500,
    });
    expect(discount).toBe(0);
  });
});
