import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, MapPin, Search, Ticket } from 'lucide-react';
import { SUPPORTED_CITIES } from '@cinebook/shared';
import EventDetailsDialog from './EventDetailsDialog.js';

type EventTicket = { id: string; name: string; price: number };
type CineEvent = {
  id: string;
  title: string;
  slug: string;
  description: string;
  posterUrl: string;
  venueName: string;
  startTime: string;
  category: { name: string; slug: string };
  city: { name: string; slug: string };
  tickets: EventTicket[];
};
type EventsPayload = { success: boolean; data: CineEvent[]; pagination?: { page: number; limit: number; hasMore: boolean } };

const categories = [
  { label: 'All events', value: '' },
  { label: 'Concerts', value: 'concerts' },
  { label: 'Sports', value: 'sports' },
  { label: 'Comedy', value: 'comedy' },
  { label: 'Theatre', value: 'theatre' },
  { label: 'Festivals', value: 'festivals' },
  { label: 'Special events', value: 'special-events' },
];

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

export default function EventDiscoverySection({ city, authToken, onRequestSignIn }: { city: string; authToken: string; onRequestSignIn: () => void }) {
  const [events, setEvents] = useState<CineEvent[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedEventSlug, setSelectedEventSlug] = useState<string | null>(null);

  const citySlug = useMemo(() => SUPPORTED_CITIES.find((item) => item.name === city)?.slug ?? 'hyderabad', [city]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(false);
      try {
        const params = new URLSearchParams({ citySlug, page: String(page), limit: '8' });
        if (search.trim()) params.set('search', search.trim());
        if (category) params.set('category', category);
        const response = await fetch(`/api/events?${params.toString()}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Event service unavailable');
        const payload = (await response.json()) as EventsPayload;
        setEvents((current) => page === 1 ? payload.data ?? [] : [...current, ...(payload.data ?? [])]);
        setHasMore(payload.pagination?.hasMore ?? false);
      } catch {
        if (!controller.signal.aborted) {
          setError(true);
          if (page === 1) setEvents([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [citySlug, search, category, page]);

  function updateSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function updateCategory(value: string) {
    setCategory(value);
    setPage(1);
  }

  return (
    <section className="event-discovery" id="events" aria-labelledby="events-heading">
      <div className="event-discovery-heading">
        <div><span className="eyebrow">MORE THAN MOVIES</span><h2 id="events-heading">Live events<span>.</span></h2><p>Concerts, comedy, sports, theatre and the moments in between.</p></div>
        <label className="event-search"><Search size={17} /><input aria-label="Search events" placeholder="Search events or venues..." value={search} onChange={(event) => updateSearch(event.target.value)} /></label>
      </div>
      <div className="event-filters" aria-label="Filter events by category">
        {categories.map((item) => <button key={item.value || 'all'} type="button" className={category === item.value ? 'active' : ''} aria-pressed={category === item.value} onClick={() => updateCategory(item.value)}>{item.label}</button>)}
      </div>
      {loading && page === 1 ? <div className="event-feedback" role="status">Finding live events in {city}…</div>
        : error && events.length === 0 ? <div className="event-feedback" role="alert">Live events are temporarily unavailable. Please try again.</div>
        : events.length === 0 ? <div className="event-feedback">No upcoming events found. Try another search or category.</div>
        : <div className="event-grid">{events.map((event) => {
          const lowestPrice = event.tickets.length ? Math.min(...event.tickets.map((ticket) => ticket.price)) : null;
          return <article className="event-card" key={event.id}>
            <div className="event-card-image">{event.posterUrl ? <img src={event.posterUrl} alt={event.title} loading="lazy" /> : <div className="event-card-placeholder"><Ticket size={30} /><span>{event.category.name}</span></div>}<span className="event-category">{event.category.name}</span></div>
            <div className="event-card-content"><h3>{event.title}</h3><p className="event-venue"><MapPin size={13} />{event.venueName} · {event.city.name}</p><p className="event-date"><CalendarDays size={13} />{formatEventDate(event.startTime)}</p><div className="event-card-footer"><span>{lowestPrice === null ? 'Tickets coming soon' : `From ₹${lowestPrice.toLocaleString('en-IN')}`}</span><button className="event-details-button" type="button" onClick={() => setSelectedEventSlug(event.slug)}>View details <span>→</span></button></div></div>
          </article>;
        })}</div>}
      {error && events.length > 0 && <p className="event-inline-error" role="alert">More events could not be loaded. Your current results are still available.</p>}
      {hasMore && !loading && <button className="event-load-more" type="button" onClick={() => setPage((current) => current + 1)}>Load more events</button>}
      {loading && page > 1 && <p className="event-loading-more" role="status">Loading more events…</p>}
      {selectedEventSlug && <EventDetailsDialog slug={selectedEventSlug} onClose={() => setSelectedEventSlug(null)} authToken={authToken} onRequestSignIn={() => { setSelectedEventSlug(null); onRequestSignIn(); }} />}
    </section>
  );
}
