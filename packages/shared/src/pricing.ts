import { BOOKING_CONFIG } from './constants.js';

export interface CouponInput {
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  maxDiscount?: number | null;
  minOrderAmount?: number | null;
}

export interface FareBreakdown {
  ticketSubtotal: number;
  convenienceFee: number;
  gstAmount: number;
  discountAmount: number;
  totalAmount: number;
}

export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateDiscount(subtotal: number, coupon?: CouponInput | null): number {
  if (!coupon || subtotal <= 0) return 0;
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) return 0;

  let discount =
    coupon.discountType === 'PERCENTAGE'
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;

  if (coupon.maxDiscount != null && discount > coupon.maxDiscount) {
    discount = coupon.maxDiscount;
  }

  return roundCurrency(Math.min(discount, subtotal));
}

export function calculateFareBreakdown(
  seatPrices: number[],
  coupon?: CouponInput | null
): FareBreakdown {
  const ticketSubtotal = roundCurrency(seatPrices.reduce((sum, p) => sum + p, 0));
  if (ticketSubtotal <= 0) {
    return {
      ticketSubtotal: 0,
      convenienceFee: 0,
      gstAmount: 0,
      discountAmount: 0,
      totalAmount: 0,
    };
  }

  const rawConvenience = ticketSubtotal * BOOKING_CONFIG.CONVENIENCE_FEE_RATE;
  const convenienceFee = roundCurrency(
    Math.max(BOOKING_CONFIG.MIN_CONVENIENCE_FEE, rawConvenience)
  );
  const gstAmount = roundCurrency(convenienceFee * BOOKING_CONFIG.GST_RATE_ON_CONVENIENCE);
  const discountAmount = calculateDiscount(ticketSubtotal, coupon);
  const totalAmount = roundCurrency(
    Math.max(0, ticketSubtotal + convenienceFee + gstAmount - discountAmount)
  );

  return {
    ticketSubtotal,
    convenienceFee,
    gstAmount,
    discountAmount,
    totalAmount,
  };
}
