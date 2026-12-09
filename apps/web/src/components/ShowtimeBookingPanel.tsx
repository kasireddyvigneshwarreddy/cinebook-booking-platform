import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, MapPin, Armchair, Ticket } from 'lucide-react';

type Show = {
  id: string; startTime: string; endTime: string; language: string; format: string;
  silverPrice: number; goldPrice: number; premiumPrice: number;
  screen: { name: string; theatre: { id: string; name: string; address: string; city: { name: string; slug: string } } };
};
type Seat = {
  showSeatId: string; seatId: string; rowLabel: string; seatNumber: number;
  code: string; category: 'SILVER' | 'GOLD' | 'PREMIUM';
  price: number; status: 'AVAILABLE' | 'LOCKED' | 'BOOKED' | 'BLOCKED';
};
type Props = { movieId: string };

const money = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

export default function ShowtimeBookingPanel({ movieId }: Props) {
  const [shows, setShows] = useState<Show[]>([]);
  const [selectedShow, setSelectedShow] = useState<Show | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [loadingShows, setLoadingShows] = useState(true);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function loadShows() {
      setLoadingShows(true);
      try {
        const response = await fetch(`/api/shows?movieId=${encodeURIComponent(movieId)}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Showtimes are temporarily unavailable.');
        const payload = await response.json() as { success: boolean; data: Show[] };
        setShows(payload.data ?? []);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load showtimes.');
      } finally {
        if (!controller.signal.aborted) setLoadingShows(false);
      }
    }
    void loadShows();
    return () => controller.abort();
  }, [movieId]);

  async function chooseShow(show: Show) {
    setSelectedShow(show);
    setSelectedSeats([]);
    setSeats([]);
    setError('');
    setLoadingSeats(true);
    try {
      const response = await fetch(`/api/shows/${encodeURIComponent(show.id)}/seats`);
      if (!response.ok) throw new Error('Seat availability could not be loaded.');
      const payload = await response.json() as { success: boolean; data: { seats: Seat[] } };
      setSeats(payload.data.seats ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load seats.');
    } finally {
      setLoadingSeats(false);
    }
  }

  const groupedSeats = useMemo(() => {
    const groups = new Map<string, Seat[]>();
    for (const seat of seats) groups.set(seat.rowLabel, [...(groups.get(seat.rowLabel) ?? []), seat]);
    return Array.from(groups.entries());
  }, [seats]);
  const total = seats.filter((seat) => selectedSeats.includes(seat.showSeatId)).reduce((sum, seat) => sum + seat.price, 0);

  function toggleSeat(seat: Seat) {
    if (seat.status !== 'AVAILABLE') return;
    setSelectedSeats((current) => current.includes(seat.showSeatId)
      ? current.filter((id) => id !== seat.showSeatId)
      : current.length >= 10 ? current : [...current, seat.showSeatId]);
  }

  return (
    <section className="showtime-booking" aria-labelledby="showtime-heading">
      <div className="showtime-heading">
        <div><span className="eyebrow">MAKE IT A MOVIE NIGHT</span><h2 id="showtime-heading">Choose a showtime</h2></div>
        <span className="showtime-date"><CalendarDays size={15} /> Upcoming shows</span>
      </div>
      {loadingShows ? <p className="booking-muted" role="status">Finding available shows…</p>
        : shows.length === 0 ? <p className="booking-muted">No upcoming showtimes are listed for this movie yet.</p>
        : <div className="showtime-list">{shows.map((show) => (
          <button type="button" key={show.id} className={`showtime-card ${selectedShow?.id === show.id ? 'selected' : ''}`} onClick={() => void chooseShow(show)}>
            <strong>{new Date(show.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
            <span>{show.format} · {show.language}</span>
            <small>{show.screen.theatre.name} · {show.screen.name}</small>
            <em>From {money(Math.min(show.silverPrice, show.goldPrice, show.premiumPrice))}</em>
          </button>
        ))}</div>}
      {error && <p className="booking-error" role="alert">{error}</p>}
      {selectedShow && <div className="seat-selection">
        <div className="seat-venue"><MapPin size={15} /><div><strong>{selectedShow.screen.theatre.name}</strong><span>{selectedShow.screen.theatre.address}</span></div><span><Clock3 size={14} /> {new Date(selectedShow.startTime).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></div>
        {loadingSeats ? <p className="booking-muted" role="status">Loading seat map…</p> : seats.length === 0 ? <p className="booking-muted">Seat layout is not available for this show.</p> : <>
          <div className="seat-legend"><span><i className="seat-dot available" /> Available</span><span><i className="seat-dot selected" /> Selected</span><span><i className="seat-dot unavailable" /> Unavailable</span></div>
          <div className="screen-label">SCREEN THIS WAY</div>
          <div className="seat-map">{groupedSeats.map(([row, rowSeats]) => <div className="seat-row" key={row}><span className="row-label">{row}</span>{rowSeats.map((seat) => <button type="button" key={seat.showSeatId} aria-label={`Seat ${seat.code}, ${seat.category.toLowerCase()}, ${seat.status.toLowerCase()}`} aria-pressed={selectedSeats.includes(seat.showSeatId)} disabled={seat.status !== 'AVAILABLE'} className={`seat ${seat.category.toLowerCase()} ${seat.status.toLowerCase()} ${selectedSeats.includes(seat.showSeatId) ? 'chosen' : ''}`} onClick={() => toggleSeat(seat)}>{seat.seatNumber}</button>)}</div>)}</div>
          <div className="seat-category-prices"><span><i className="seat-dot silver" /> Silver <b>{money(selectedShow.silverPrice)}</b></span><span><i className="seat-dot gold" /> Gold <b>{money(selectedShow.goldPrice)}</b></span><span><i className="seat-dot premium" /> Premium <b>{money(selectedShow.premiumPrice)}</b></span></div>
          <div className="seat-summary"><div><strong>{selectedSeats.length} seat{selectedSeats.length === 1 ? '' : 's'} selected</strong><span>{selectedSeats.length ? 'Selection is not reserved until you continue with sign-in.' : 'Choose up to 10 available seats.'}</span></div><strong>{money(total)}</strong></div>
          <p className="booking-note"><Armchair size={14} /> Seat availability can change until seats are locked during checkout.</p>
        </>}
      </div>}
    </section>
  );
}
