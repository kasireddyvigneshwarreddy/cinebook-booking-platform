import { useEffect, useRef, useState } from 'react';
import { CalendarDays, MapPin, Minus, Plus, Ticket, Users, X } from 'lucide-react';
import EventCheckoutButton from './EventCheckoutButton.js';

type EventDetail = {
  id: string;
  title: string;
  slug: string;
  description: string;
  posterUrl: string;
  bannerUrl?: string | null;
  venueName: string;
  venueAddress: string;
  startTime: string;
  endTime?: string | null;
  organizer: string;
  category: { name: string };
  city: { name: string; state: string };
  tickets: { id: string; name: string; description?: string | null; price: number; totalQty: number; soldQty: number }[];
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

export default function EventDetailsDialog({ slug, onClose, authToken, onRequestSignIn }: { slug: string; onClose: () => void; authToken: string; onRequestSignIn: () => void }) {
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [bookingCode, setBookingCode] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadEvent() {
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(slug)}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Event details unavailable');
        const payload = (await response.json()) as { success: boolean; data: EventDetail };
        setEvent(payload.data);
        setSelectedTicketId((current) => current || payload.data.tickets.find((ticket) => ticket.totalQty > ticket.soldQty)?.id || '');
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadEvent();
    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const closeButton = dialog?.querySelector<HTMLButtonElement>('.event-dialog-close');
    closeButton?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((element) => element.getAttribute('aria-hidden') !== 'true');
      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div className="event-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={dialogRef} className="event-dialog" role="dialog" aria-modal="true" aria-label="Event details" tabIndex={-1}>
        <button className="event-dialog-close" type="button" aria-label="Close event details" onClick={onClose}><X size={19} /></button>
        {loading ? <div className="event-dialog-feedback" role="status">Loading event details…</div>
          : error || !event ? <div className="event-dialog-feedback" role="alert">We couldn't load this event. Please try again later.</div>
          : <>
            <div className="event-dialog-banner">{event.bannerUrl || event.posterUrl ? <img src={event.bannerUrl || event.posterUrl} alt="" /> : <Ticket size={42} />}<span>{event.category.name}</span></div>
            <div className="event-dialog-body">
              <span className="eyebrow">EVENT DETAILS</span>
              <h2 id="event-dialog-title">{event.title}</h2>
              <p className="event-dialog-description">{event.description}</p>
              <div className="event-dialog-meta"><p><CalendarDays size={15} />{formatDate(event.startTime)}{event.endTime ? ` – ${formatDate(event.endTime)}` : ''}</p><p><MapPin size={15} />{event.venueName}, {event.venueAddress}, {event.city.name}</p><p><Users size={15} />Organised by {event.organizer}</p></div>
              <div className="event-ticket-options"><h3>Ticket options</h3>
                {event.tickets.length === 0 ? <p className="event-dialog-muted">Ticket details will be announced soon.</p> : event.tickets.map((ticket) => {
                  const remaining = Math.max(0, ticket.totalQty - ticket.soldQty);
                  const selected = selectedTicketId === ticket.id;
                  return <button type="button" className={`event-ticket-option event-ticket-choice ${selected ? 'selected' : ''}`} key={ticket.id} disabled={remaining === 0 || Boolean(bookingCode)} aria-pressed={selected} onClick={() => { setSelectedTicketId(ticket.id); setQuantity(1); setCheckoutError(''); }}>
                    <div><strong>{ticket.name}</strong>{ticket.description && <span>{ticket.description}</span>}<small>{remaining > 0 ? `${remaining.toLocaleString('en-IN')} tickets available` : 'Sold out'}</small></div><b>₹{ticket.price.toLocaleString('en-IN')}</b>
                  </button>;
                })}
              </div>
              {(() => {
                const selectedTicket = event.tickets.find((ticket) => ticket.id === selectedTicketId);
                const available = selectedTicket ? Math.max(0, selectedTicket.totalQty - selectedTicket.soldQty) : 0;
                if (bookingCode) return <p className="event-booking-success" role="status">Booking confirmed! Your reference is <strong>{bookingCode}</strong>.</p>;
                if (!selectedTicket || available === 0) return <p className="event-dialog-note">All ticket options are currently sold out.</p>;
                return <div className="event-ticket-checkout">
                  <div className="event-ticket-quantity"><span>Tickets</span><div>
                    <button type="button" aria-label="Decrease ticket quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus size={14} /></button>
                    <strong aria-live="polite">{quantity}</strong>
                    <button type="button" aria-label="Increase ticket quantity" disabled={quantity >= Math.min(10, available)} onClick={() => setQuantity((value) => Math.min(Math.min(10, available), value + 1))}><Plus size={14} /></button>
                  </div></div>
                  <p className="event-ticket-total">Total <strong>₹{(selectedTicket.price * quantity).toLocaleString('en-IN')}</strong></p>
                  {checkoutError && <p className="event-checkout-error" role="alert">{checkoutError}</p>}
                  {authToken ? <EventCheckoutButton eventId={event.id} eventTitle={event.title} ticketId={selectedTicket.id} ticketName={selectedTicket.name} quantity={quantity} authToken={authToken} onComplete={(code) => { setBookingCode(code); setEvent((current) => current ? { ...current, tickets: current.tickets.map((ticket) => ticket.id === selectedTicket.id ? { ...ticket, soldQty: ticket.soldQty + quantity } : ticket) } : current); }} onError={setCheckoutError} />
                    : <button type="button" className="primary-button event-checkout-button" onClick={onRequestSignIn}>Sign in to book tickets</button>}
                  <p className="event-dialog-note">Secure checkout powered by Razorpay. Tickets are confirmed after payment verification.</p>
                </div>;
              })()}
            </div>
          </>}
      </section>
    </div>
  );
}
