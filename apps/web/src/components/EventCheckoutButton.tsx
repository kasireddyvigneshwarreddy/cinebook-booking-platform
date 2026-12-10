import { useRef, useState } from 'react';

type EventCheckoutOrder = {
  bookingId: string;
  bookingCode: string;
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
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
  eventId: string;
  eventTitle: string;
  ticketId: string;
  ticketName: string;
  quantity: number;
  authToken: string;
  onComplete: (bookingCode: string) => void;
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

export default function EventCheckoutButton({ eventId, eventTitle, ticketId, ticketName, quantity, authToken, onComplete, onError }: Props) {
  const [loading, setLoading] = useState(false);
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  async function startCheckout() {
    if (loading || quantity < 1 || !authToken) return;
    setLoading(true);
    try {
      const fingerprint = `${eventId}:${ticketId}:${quantity}`;
      if (idempotencyRef.current?.fingerprint !== fingerprint) {
        idempotencyRef.current = { fingerprint, key: crypto.randomUUID() };
      }
      const response = await fetch('/api/bookings/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ eventId, eventTicketId: ticketId, quantity, idempotencyKey: idempotencyRef.current.key }),
      });
      const payload = await response.json() as { success: boolean; data?: EventCheckoutOrder; error?: { message?: string } };
      if (!response.ok || !payload.success || !payload.data) {
        throw new Error(payload.error?.message || 'Could not start event checkout. Please refresh ticket availability.');
      }

      const available = await loadRazorpay();
      if (!available || !window.Razorpay) {
        throw new Error('Secure payment checkout could not be loaded. Please try again.');
      }

      const order = payload.data;
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'CineBook',
        description: `${eventTitle} · ${ticketName} × ${quantity}`,
        order_id: order.orderId,
        theme: { color: '#e45b42' },
        modal: { ondismiss: () => setLoading(false) },
        handler: async (result) => {
          try {
            const verification = await fetch(`/api/bookings/${encodeURIComponent(order.bookingId)}/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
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
      onError(cause instanceof Error ? cause.message : 'Unable to start event checkout.');
      setLoading(false);
    }
  }

  return (
    <button type="button" className="primary-button event-checkout-button" onClick={() => void startCheckout()} disabled={loading || quantity < 1}>
      {loading ? 'Opening secure checkout…' : 'Continue to secure payment'}
    </button>
  );
}
