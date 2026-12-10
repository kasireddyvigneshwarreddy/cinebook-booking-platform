import crypto from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    payment: { findUnique: vi.fn() },
    eventTicket: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    showSeat: { findMany: vi.fn() },
    booking: { findFirst: vi.fn(), findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock('../services/email.service.js', () => ({
  sendBookingConfirmationEmail: vi.fn().mockResolvedValue({ delivered: true, mode: 'mock' }),
}));
vi.mock('../middleware/auth.js', () => ({
  requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { id: 'customer-1', email: 'customer@example.com', name: 'Customer', role: 'CUSTOMER' };
    next();
  },
  optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { sendBookingConfirmationEmail } from '../services/email.service.js';
import { env } from '../config/env.js';

describe('Booking checkout routes', () => {
  const app = createApp();

  beforeEach(() => vi.clearAllMocks());


  it('rejects event checkout when the event ticket is unavailable', async () => {
    vi.mocked(prisma.eventTicket.findFirst).mockResolvedValueOnce(null as never);

    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      quantity: 2,
      idempotencyKey: 'event-checkout-0001',
    });

    expect(response.status).toBe(404);
    expect(response.body.error.message).toMatch(/ticket option was not found/i);
    expect(prisma.payment.findUnique).toHaveBeenCalledWith({
      where: { idempotencyKey: 'event-checkout-0001' },
      include: { booking: true },
    });
  });

  it('validates event checkout quantity and idempotency key', async () => {
    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      quantity: 0,
      idempotencyKey: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.eventTicket.findFirst).not.toHaveBeenCalled();
  });

  it('rejects duplicate seat IDs before creating a payment order', async () => {
    const response = await request(app).post('/api/bookings').send({
      showId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      showSeatIds: [
        'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
        'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      ],
      idempotencyKey: 'checkout-attempt-0001',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/duplicate seats/i);
    expect(prisma.showSeat.findMany).not.toHaveBeenCalled();
  });

  it('validates the checkout request shape', async () => {
    const response = await request(app).post('/api/bookings').send({
      showId: 'not-a-uuid',
      showSeatIds: [],
      idempotencyKey: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.payment.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a repeated confirmation with a different payment reference', async () => {
    vi.mocked(prisma.booking.findFirst).mockResolvedValueOnce({
      id: 'booking-1',
      userId: 'customer-1',
      bookingCode: 'CB123ABC',
      status: 'CONFIRMED',
      payment: { providerOrderId: 'order-original', providerPaymentId: 'payment-original' },
      bookingSeats: [],
    } as never);

    const response = await request(app).post('/api/bookings/booking-1/verify').send({
      razorpay_order_id: 'order-other',
      razorpay_payment_id: 'payment-other',
      razorpay_signature: 'invalid-signature',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/already been confirmed/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns the same booking for a matching repeated payment confirmation', async () => {
    vi.mocked(prisma.booking.findFirst).mockResolvedValueOnce({
      id: 'booking-1',
      userId: 'customer-1',
      bookingCode: 'CB123ABC',
      status: 'CONFIRMED',
      payment: { providerOrderId: 'order-original', providerPaymentId: 'payment-original' },
      bookingSeats: [],
    } as never);

    const response = await request(app).post('/api/bookings/booking-1/verify').send({
      razorpay_order_id: 'order-original',
      razorpay_payment_id: 'payment-original',
      razorpay_signature: 'already-verified',
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ bookingCode: 'CB123ABC', status: 'CONFIRMED' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });


  it('sends an event ticket confirmation email after payment is verified', async () => {
    const orderId = 'event-order-1';
    const paymentId = 'event-payment-1';
    const signature = crypto.createHmac('sha256', env.razorpayKeySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    vi.mocked(prisma.booking.findFirst).mockResolvedValueOnce({
      id: 'event-booking-1',
      userId: 'customer-1',
      bookingCode: 'CBEVENT123',
      bookingType: 'EVENT',
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      eventQuantity: 2,
      totalAmount: 1180,
      status: 'PENDING_PAYMENT',
      payment: { providerOrderId: orderId },
      bookingSeats: [],
      user: { name: 'Customer', email: 'customer@example.com' },
      event: { title: 'Summer Music Festival', venueName: 'Open Air Arena', startTime: new Date('2027-01-15T18:00:00.000Z') },
      eventTicket: { name: 'VIP Pass' },
    } as never);
    vi.mocked(prisma.$transaction).mockResolvedValueOnce({} as never);

    const response = await request(app).post('/api/bookings/event-booking-1/verify').send({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ bookingCode: 'CBEVENT123', status: 'CONFIRMED' });
    expect(sendBookingConfirmationEmail).toHaveBeenCalledWith({
      to: 'customer@example.com',
      name: 'Customer',
      bookingCode: 'CBEVENT123',
      title: 'Summer Music Festival',
      venue: 'Open Air Arena',
      showTime: '2027-01-15T18:00:00.000Z',
      seatsLabel: 'VIP Pass × 2',
      totalAmount: 1180,
    });
  });

  it('rejects invalid booking history pagination values', async () => {
    const response = await request(app).get('/api/bookings/mine?page=0&limit=500');

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/limit must be between 1 and 100/i);
    expect(prisma.booking.findMany).not.toHaveBeenCalled();
  });

  it('applies the requested page and limit to booking history', async () => {
    vi.mocked(prisma.booking.findMany).mockResolvedValueOnce([] as never);

    const response = await request(app).get('/api/bookings/mine?page=3&limit=5');

    expect(response.status).toBe(200);
    expect(response.body.meta).toEqual({ page: 3, limit: 5, hasMore: false });
    expect(prisma.booking.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'customer-1' },
      skip: 10,
      take: 5,
    }));
  });

  it('returns the signed-in customer booking history', async () => {
    vi.mocked(prisma.booking.findMany).mockResolvedValueOnce([] as never);

    const response = await request(app).get('/api/bookings/mine');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual([]);
    expect(prisma.booking.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 'customer-1' },
      orderBy: { createdAt: 'desc' },
      include: expect.objectContaining({
        event: { include: { city: true, category: true } },
        eventTicket: true,
      }),
    }));
  });

  it('rejects a payment signature that does not match the Razorpay order and payment IDs', async () => {
    vi.mocked(prisma.booking.findFirst).mockResolvedValueOnce({
      id: 'booking-pending',
      userId: 'customer-1',
      bookingCode: 'CBPENDING1',
      bookingType: 'MOVIE',
      showId: 'show-1',
      status: 'PENDING_PAYMENT',
      payment: { providerOrderId: 'order-valid' },
      bookingSeats: [{ showSeatId: 'show-seat-1' }],
    } as never);

    const response = await request(app).post('/api/bookings/booking-pending/verify').send({
      razorpay_order_id: 'order-valid',
      razorpay_payment_id: 'payment-1',
      razorpay_signature: 'not-a-valid-hmac',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/signature verification failed/i);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not reveal or verify a booking owned by another customer', async () => {
    vi.mocked(prisma.booking.findFirst).mockResolvedValueOnce(null as never);

    const response = await request(app).post('/api/bookings/private-booking/verify').send({
      razorpay_order_id: 'order-1',
      razorpay_payment_id: 'payment-1',
      razorpay_signature: 'signature',
    });

    expect(response.status).toBe(404);
    expect(response.body.error.message).toMatch(/checkout was not found/i);
    expect(prisma.booking.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'private-booking', userId: 'customer-1' },
    }));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });


  it('returns the original event checkout when the same user retries its idempotency key', async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce({
      bookingId: 'event-booking-1',
      providerOrderId: 'order-existing',
      amount: 1250,
      currency: 'INR',
      status: 'CREATED',
      booking: {
        userId: 'customer-1',
        bookingType: 'EVENT',
        eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
        eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
        eventQuantity: 2,
        bookingCode: 'CBEVENT001',
      },
    } as never);

    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      quantity: 2,
      idempotencyKey: 'event-checkout-retry-001',
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      bookingId: 'event-booking-1',
      bookingCode: 'CBEVENT001',
      orderId: 'order-existing',
      amount: 1250,
      currency: 'INR',
      status: 'CREATED',
    });
    expect(prisma.eventTicket.findFirst).not.toHaveBeenCalled();
  });

  it('rejects reuse of an event checkout idempotency key for different ticket details', async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce({
      bookingId: 'event-booking-1',
      providerOrderId: 'order-existing',
      amount: 1250,
      currency: 'INR',
      status: 'CREATED',
      booking: {
        userId: 'customer-1',
        bookingType: 'EVENT',
        eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
        eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
        eventQuantity: 2,
        bookingCode: 'CBEVENT001',
      },
    } as never);

    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'b2e9c27f-3c50-4a9d-91bb-2f92b5cdae22',
      quantity: 2,
      idempotencyKey: 'event-checkout-retry-001',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/different checkout/i);
    expect(prisma.eventTicket.findFirst).not.toHaveBeenCalled();
  });


  it('rejects movie checkout when the requested seats are no longer held by the customer', async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce(null as never);
    vi.mocked(prisma.showSeat.findMany).mockResolvedValueOnce([] as never);
    const response = await request(app).post('/api/bookings').send({
      showId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      showSeatIds: ['a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11'],
      idempotencyKey: 'movie-checkout-expired-01',
    });
    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/seat hold has expired or changed/i);
    expect(prisma.showSeat.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        status: 'LOCKED',
        lockedByUserId: 'customer-1',
        lockedUntil: { gt: expect.any(Date) },
      }),
    }));
  });

  it('rejects a movie checkout when the show has already started', async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce(null as never);
    vi.mocked(prisma.showSeat.findMany).mockResolvedValueOnce([{
      id: 'show-seat-1',
      showId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      price: 250,
      seat: { code: 'A1', category: 'STANDARD' },
      show: {
        startTime: new Date('2020-01-01T10:00:00.000Z'),
        movie: { title: 'Past Screening' },
        screen: { theatre: { name: 'Central Cinemas' } },
      },
    }] as never);
    const response = await request(app).post('/api/bookings').send({
      showId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      showSeatIds: ['a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11'],
      idempotencyKey: 'movie-checkout-past-show-01',
    });
    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/show is no longer available/i);
  });


  it('prevents a different customer from reusing an existing event checkout key', async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce({
      bookingId: 'event-booking-1',
      providerOrderId: 'order-existing',
      amount: 1250,
      currency: 'INR',
      status: 'CREATED',
      booking: {
        userId: 'another-customer',
        bookingType: 'EVENT',
        eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
        eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
        eventQuantity: 2,
        bookingCode: 'CBEVENT001',
      },
    } as never);

    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      quantity: 2,
      idempotencyKey: 'event-checkout-retry-002',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/already in use/i);
    expect(prisma.eventTicket.findFirst).not.toHaveBeenCalled();
  });

  it('does not reuse an event checkout key when the quantity changes', async () => {
    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce({
      bookingId: 'event-booking-1',
      providerOrderId: 'order-existing',
      amount: 1250,
      currency: 'INR',
      status: 'CREATED',
      booking: {
        userId: 'customer-1',
        bookingType: 'EVENT',
        eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
        eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
        eventQuantity: 2,
        bookingCode: 'CBEVENT001',
      },
    } as never);

    const response = await request(app).post('/api/bookings/event').send({
      eventId: '8d5c6b14-9c42-4d31-aed8-f77a79e69c01',
      eventTicketId: 'a1d8b16e-2b4f-49ac-80aa-1f81a4cbad11',
      quantity: 3,
      idempotencyKey: 'event-checkout-retry-003',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toMatch(/different checkout/i);
    expect(prisma.eventTicket.findFirst).not.toHaveBeenCalled();
  });

});
