import { useRef, useState } from 'react';

type CheckoutOrder = {
  bookingId: string;
  bookingCode: string;
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  checkoutExpiresAt?: string;
  summary?: { movie: string; theatre: string; seats: string[]; totalAmount: number };
};
type RazorpayResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (result: RazorpayResult) => void | Promise<void>;
  modal: { ondismiss: () => void };
  theme: { color: string };
};
declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

type Props = {
  showId: string;
  showSeatIds: string[];
  authToken: string;
  onComplete: (bookingCode: string) => void;
  onHoldExtended?: (expiresAt: string) => void;
  onError: (message: string) => void;
};

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutButton({ showId, showSeatIds, authToken, onComplete, onHoldExtended, onError }: Props) {
  const [loading, setLoading] = useState(false);
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  async function startCheckout() {
    if (loading || showSeatIds.length === 0) return;
    setLoading(true);
    try {
      const fingerprint = `${showId}:${[...showSeatIds].sort().join(',')}`;
      if (idempotencyRef.current?.fingerprint !== fingerprint) {
        idempotencyRef.current = { fingerprint, key: crypto.randomUUID() };
      }
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          showId,
          showSeatIds,
          idempotencyKey: idempotencyRef.current.key,
        }),
      });
      const payload = await response.json() as { success: boolean; data?: CheckoutOrder; error?: { message?: string } };
      if (!response.ok || !payload.success || !payload.data) {
        throw new Error(payload.error?.message || 'Could not start checkout. Please refresh your seat selection.');
      }

      const available = await loadRazorpay();
      if (!available || !window.Razorpay) {
        throw new Error('Payment checkout could not be loaded. Your seats remain on hold; please try again.');
      }

      const order = payload.data;
      if (order.checkoutExpiresAt) onHoldExtended?.(order.checkoutExpiresAt);
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'CineBook',
        description: order.summary ? `${order.summary.movie} · ${order.summary.seats.join(', ')}` : `Booking ${order.bookingCode}`,
        order_id: order.orderId,
        theme: { color: '#e45b42' },
        modal: { ondismiss: () => setLoading(false) },
        handler: async (result) => {
          try {
            const verification = await fetch(`/api/bookings/${encodeURIComponent(order.bookingId)}/verify`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify(result),
            });
            const verified = await verification.json() as { success: boolean; data?: { bookingCode: string }; error?: { message?: string } };
            if (!verification.ok || !verified.success || !verified.data) {
              throw new Error(verified.error?.message || 'Payment was received but booking confirmation is pending. Contact support with your payment reference.');
            }
            onComplete(verified.data.bookingCode);
          } catch (cause) {
            onError(cause instanceof Error ? cause.message : 'Payment verification could not be completed.');
          } finally {
            setLoading(false);
          }
        },
      });
      checkout.open();
    } catch (cause) {
      onError(cause instanceof Error ? cause.message : 'Unable to start checkout.');
      setLoading(false);
    }
  }

  return (
    <button type="button" className="primary-button" onClick={() => void startCheckout()} disabled={loading || showSeatIds.length === 0}>
      {loading ? 'Opening secure checkout…' : 'Proceed to payment'}
    </button>
  );
}
