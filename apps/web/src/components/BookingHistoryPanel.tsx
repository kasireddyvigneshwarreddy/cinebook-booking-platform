import { useEffect, useState } from 'react';
import { CalendarDays, MapPin, Ticket, X } from 'lucide-react';

type Booking = {
  id: string;
  bookingCode: string;
  status: string;
  createdAt: string;
  totalAmount: number;
  bookingSeats: Array<{ seatCode: string }>;
  show?: {
    startTime: string;
    movie: { title: string };
    screen: { theatre: { name: string } };
  } | null;
  event?: {
    title: string;
    venueName: string;
    venueAddress: string;
    startTime: string;
    city: { name: string };
  } | null;
  eventTicket?: { name: string } | null;
  eventQuantity: number;
};
type Props = { authToken: string; onClose: () => void };

const money = (amount: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
}).format(amount);

export default function BookingHistoryPanel({ authToken, onClose }: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function loadBookings() {
      setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/bookings/mine?limit=20', {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: controller.signal,
        });
        const payload = await response.json() as { success: boolean; data?: Booking[]; error?: { message?: string } };
        if (!response.ok || !payload.success) {
          throw new Error(payload.error?.message || 'Your booking history could not be loaded.');
        }
        setBookings(payload.data ?? []);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Your booking history could not be loaded.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadBookings();
    return () => controller.abort();
  }, [authToken]);

  return (
    <div className="booking-history-backdrop" role="presentation" onClick={onClose}>
      <section className="booking-history-panel" role="dialog" aria-modal="true" aria-labelledby="booking-history-title" onClick={(event) => event.stopPropagation()}>
        <header className="booking-history-header">
          <div><span className="eyebrow">YOUR CINEBOOK ACCOUNT</span><h2 id="booking-history-title">My bookings</h2></div>
          <button type="button" className="icon-button" aria-label="Close booking history" onClick={onClose}><X size={18} /></button>
        </header>
        {loading ? <p className="booking-history-state" role="status">Loading your bookings…</p>
          : error ? <p className="booking-error" role="alert">{error}</p>
          : bookings.length === 0 ? <p className="booking-history-state">You haven’t booked anything yet. Your next movie night starts here.</p>
          : <div className="booking-history-list">{bookings.map((booking) => (
            <article className="booking-history-card" key={booking.id}>
              <div className="booking-history-card-top"><span><Ticket size={15} /> {booking.bookingCode}</span><strong className={`booking-status ${booking.status.toLowerCase()}`}>{booking.status.replaceAll('_', ' ')}</strong></div>
              <h3>{booking.show?.movie.title ?? booking.event?.title ?? 'Booking details unavailable'}</h3>
              {booking.show && <p><MapPin size={14} /> {booking.show.screen.theatre.name}</p>}
              {booking.event && <p><MapPin size={14} /> {booking.event.venueName}, {booking.event.city.name}</p>}
              {booking.show && <p><CalendarDays size={14} /> {new Date(booking.show.startTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>}
              {booking.event && <p><CalendarDays size={14} /> {new Date(booking.event.startTime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>}
              <div className="booking-history-card-bottom"><span>{booking.event ? `${booking.eventTicket?.name ?? 'Event tickets'}: ${booking.eventQuantity}` : `Seats: ${booking.bookingSeats.map((seat) => seat.seatCode).join(', ') || '—'}`}</span><strong>{money(booking.totalAmount)}</strong></div>
            </article>
          ))}</div>}
      </section>
    </div>
  );
}
