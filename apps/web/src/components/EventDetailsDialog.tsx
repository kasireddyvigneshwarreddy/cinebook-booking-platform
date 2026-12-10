import { useEffect, useRef, useState } from 'react';
import { CalendarDays, MapPin, Ticket, Users, X } from 'lucide-react';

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

export default function EventDetailsDialog({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadEvent() {
      try {
        const response = await fetch(`/api/events/${encodeURIComponent(slug)}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Event details unavailable');
        const payload = (await response.json()) as { success: boolean; data: EventDetail };
        setEvent(payload.data);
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
                  return <div className="event-ticket-option" key={ticket.id}><div><strong>{ticket.name}</strong>{ticket.description && <span>{ticket.description}</span>}<small>{remaining > 0 ? `${remaining.toLocaleString('en-IN')} tickets available` : 'Sold out'}</small></div><b>₹{ticket.price.toLocaleString('en-IN')}</b></div>;
                })}
              </div>
              <p className="event-dialog-note">Ticket booking for live events will be available soon.</p>
            </div>
          </>}
      </section>
    </div>
  );
}
