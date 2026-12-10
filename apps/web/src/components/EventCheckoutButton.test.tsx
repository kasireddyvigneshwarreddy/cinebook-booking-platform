import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EventCheckoutButton from './EventCheckoutButton.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete window.Razorpay;
});

describe('EventCheckoutButton', () => {
  it('creates an authenticated event checkout and verifies the payment result', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: {
          bookingId: 'booking-1', bookingCode: 'CB-EVENT-1', orderId: 'order-1',
          amount: 102000, currency: 'INR', keyId: 'rzp_test_key',
        } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: { bookingCode: 'CB-EVENT-1' } }),
      });
    vi.stubGlobal('fetch', fetchMock);
    let checkoutOptions: { handler: (result: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void } | undefined;
    class FakeRazorpay {
      constructor(options: typeof checkoutOptions) { checkoutOptions = options; }
      open = vi.fn();
    }
    window.Razorpay = FakeRazorpay as never;

    const onComplete = vi.fn();
    const onError = vi.fn();
    const user = userEvent.setup();
    render(<EventCheckoutButton eventId="event-1" eventTitle="Summer Music Festival" ticketId="ticket-1" ticketName="VIP" quantity={2} authToken="customer-token" onComplete={onComplete} onError={onError} />);

    await user.click(screen.getByRole('button', { name: /continue to secure payment/i }));
    await waitFor(() => expect(checkoutOptions).toBeDefined());
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/bookings/event', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer customer-token' }),
      body: expect.stringContaining('"quantity":2'),
    }));

    await checkoutOptions!.handler({
      razorpay_order_id: 'order-1',
      razorpay_payment_id: 'payment-1',
      razorpay_signature: 'signature-1',
    });
    await waitFor(() => expect(onComplete).toHaveBeenCalledWith('CB-EVENT-1'));
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/bookings/booking-1/verify', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer customer-token' }),
    }));
    expect(onError).not.toHaveBeenCalled();
  });

  it('shows the API error when ticket checkout cannot be created', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ success: false, error: { message: 'Not enough tickets are available.' } }),
    }));
    const onError = vi.fn();
    const user = userEvent.setup();
    render(<EventCheckoutButton eventId="event-1" eventTitle="Summer Music Festival" ticketId="ticket-1" ticketName="VIP" quantity={2} authToken="customer-token" onComplete={vi.fn()} onError={onError} />);
    await user.click(screen.getByRole('button', { name: /continue to secure payment/i }));
    await waitFor(() => expect(onError).toHaveBeenCalledWith('Not enough tickets are available.'));
  });
});
