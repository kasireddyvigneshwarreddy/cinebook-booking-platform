import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CheckoutButton from './CheckoutButton.js';

describe('CheckoutButton', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal('fetch', vi.fn());
  });

  it('creates an order, verifies payment, and reports the confirmed booking', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        success: true,
        data: {
          bookingId: 'booking-1',
          bookingCode: 'CB123ABC',
          orderId: 'order-1',
          amount: 25000,
          currency: 'INR',
          keyId: 'rzp_test_key',
          summary: { movie: 'Test Movie', theatre: 'Central Cinema', seats: ['A1'], totalAmount: 250 },
        },
      }), { status: 201, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        success: true,
        data: { bookingCode: 'CB123ABC', status: 'CONFIRMED' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const onComplete = vi.fn();
    const onError = vi.fn();
    Object.defineProperty(window, 'Razorpay', {
      configurable: true,
      value: vi.fn().mockImplementation((options: { handler: (result: unknown) => Promise<void> }) => ({
        open: () => void options.handler({
          razorpay_order_id: 'order-1',
          razorpay_payment_id: 'payment-1',
          razorpay_signature: 'signature-1',
        }),
      })),
    });

    render(<CheckoutButton showId="show-1" showSeatIds={['seat-1']} authToken="token-1" onComplete={onComplete} onError={onError} />);
    fireEvent.click(screen.getByRole('button', { name: /proceed to payment/i }));

    await waitFor(() => expect(onComplete).toHaveBeenCalledWith('CB123ABC'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/bookings');
    expect(fetchMock.mock.calls[1][0]).toBe('/api/bookings/booking-1/verify');
    expect(onError).not.toHaveBeenCalled();
  });

  it('reuses the same idempotency key when checkout is retried for the same seats', async () => {
    vi.stubGlobal('crypto', { randomUUID: vi.fn().mockReturnValue('stable-checkout-key-123') });
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify({
        success: true,
        data: { bookingId: 'booking-1', bookingCode: 'CB123ABC', orderId: 'order-1', amount: 25000, currency: 'INR', keyId: 'rzp_test_key' },
      }), { status: 201, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        success: true,
        data: { bookingId: 'booking-1', bookingCode: 'CB123ABC', orderId: 'order-1', amount: 25000, currency: 'INR', keyId: 'rzp_test_key' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    Object.defineProperty(window, 'Razorpay', {
      configurable: true,
      value: vi.fn().mockImplementation((options: { modal: { ondismiss: () => void } }) => ({
        open: () => options.modal.ondismiss(),
      })),
    });

    render(<CheckoutButton showId="show-1" showSeatIds={['seat-1']} authToken="token-1" onComplete={vi.fn()} onError={vi.fn()} />);
    const button = screen.getByRole('button', { name: /proceed to payment/i });
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    const firstBody = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body));
    const secondBody = JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body));
    expect(firstBody.idempotencyKey).toBe('stable-checkout-key-123');
    expect(secondBody.idempotencyKey).toBe(firstBody.idempotencyKey);
  });

  it('shows a useful message when the booking order cannot be created', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({
      success: false,
      error: { message: 'Your seat hold expired.' },
    }), { status: 409, headers: { 'Content-Type': 'application/json' } }));

    const onError = vi.fn();
    render(<CheckoutButton showId="show-1" showSeatIds={['seat-1']} authToken="token-1" onComplete={vi.fn()} onError={onError} />);
    fireEvent.click(screen.getByRole('button', { name: /proceed to payment/i }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith('Your seat hold expired.'));
  });
});
