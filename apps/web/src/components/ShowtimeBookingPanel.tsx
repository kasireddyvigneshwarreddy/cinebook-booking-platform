import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import CheckoutButton from './CheckoutButton.js';
import { CalendarDays, Clock3, MapPin, Armchair } from 'lucide-react';

type Show = {
  id: string; startTime: string; endTime: string; language: string; format: string;
  silverPrice: number; goldPrice: number; premiumPrice: number;
  screen: { name: string; theatre: { id: string; name: string; address: string; city: { name: string; slug: string } } };
};
type Seat = {
  showSeatId: string; seatId: string; rowLabel: string; seatNumber: number;
  code: string; category: 'SILVER' | 'GOLD' | 'PREMIUM';
  price: number; status: 'AVAILABLE' | 'LOCKED' | 'BOOKED' | 'BLOCKED';
  lockedByUserId?: string | null; lockedUntil?: string | null;
};
type Props = { movieId: string; authToken: string; onRequestSignIn: () => void };

const money = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
const apiOrigin = import.meta.env.VITE_API_URL || undefined;

export default function ShowtimeBookingPanel({ movieId, authToken, onRequestSignIn }: Props) {
  const [shows, setShows] = useState<Show[]>([]);
  const [selectedShow, setSelectedShow] = useState<Show | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [lockedSeats, setLockedSeats] = useState<string[]>([]);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [loadingShows, setLoadingShows] = useState(true);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [locking, setLocking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmedBookingCode, setConfirmedBookingCode] = useState('');

  async function refreshSeats(showId: string) {
    const response = await fetch(`/api/shows/${encodeURIComponent(showId)}/seats`);
    if (!response.ok) throw new Error('Seat availability could not be refreshed.');
    const payload = await response.json() as { success: boolean; data: { seats: Seat[] } };
    setSeats(payload.data.seats ?? []);
  }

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

  useEffect(() => {
    if (!selectedShow) return;
    const socket = io(apiOrigin, { auth: authToken ? { token: authToken } : {}, transports: ['websocket', 'polling'] });
    socket.emit('show:join', selectedShow.id);
    const handleUpdate = (event: { showId: string }) => {
      if (event.showId === selectedShow.id) void refreshSeats(selectedShow.id).catch(() => setError('Live seat updates are temporarily unavailable.'));
    };
    socket.on('seats:updated', handleUpdate);
    return () => {
      socket.emit('show:leave', selectedShow.id);
      socket.off('seats:updated', handleUpdate);
      socket.disconnect();
    };
  }, [selectedShow, authToken]);

  useEffect(() => {
    if (!lockedUntil) {
      setSecondsRemaining(0);
      return;
    }
    const updateCountdown = () => {
      const remaining = Math.max(0, Math.ceil((new Date(lockedUntil).getTime() - Date.now()) / 1000));
      setSecondsRemaining(remaining);
      if (remaining === 0) {
        setLockedSeats([]);
        setLockedUntil(null);
        setSelectedSeats([]);
        if (selectedShow) void refreshSeats(selectedShow.id);
        setNotice('Your seat hold expired. Please select your seats again.');
      }
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [lockedUntil, selectedShow]);

  async function chooseShow(show: Show) {
    if (lockedSeats.length && selectedShow) {
      await releaseSeats(false);
    }
    setSelectedShow(show);
    setSelectedSeats([]);
    setLockedSeats([]);
    setLockedUntil(null);
    setSeats([]);
    setError('');
    setNotice('');
    setConfirmedBookingCode('');
    setLoadingSeats(true);
    try {
      await refreshSeats(show.id);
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
  const activeIds = lockedSeats.length ? lockedSeats : selectedSeats;
  const total = seats.filter((seat) => activeIds.includes(seat.showSeatId)).reduce((sum, seat) => sum + seat.price, 0);

  function toggleSeat(seat: Seat) {
    if (lockedSeats.length || seat.status !== 'AVAILABLE') return;
    setSelectedSeats((current) => current.includes(seat.showSeatId)
      ? current.filter((id) => id !== seat.showSeatId)
      : current.length >= 10 ? current : [...current, seat.showSeatId]);
    setNotice('');
  }

  async function lockSelectedSeats() {
    if (!selectedShow || selectedSeats.length === 0) return;
    if (!authToken) {
      onRequestSignIn();
      return;
    }
    setLocking(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/shows/${encodeURIComponent(selectedShow.id)}/lock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ showSeatIds: selectedSeats }),
      });
      const payload = await response.json() as {
        success: boolean;
        data?: { lockedSeatIds: string[]; lockedUntil: string };
        message?: string;
        error?: { message?: string };
      };
      if (!response.ok || !payload.success || !payload.data) {
        throw new Error(payload.error?.message || payload.message || 'These seats could not be reserved. Refresh and try again.');
      }
      setLockedSeats(payload.data.lockedSeatIds);
      setSelectedSeats([]);
      setLockedUntil(payload.data.lockedUntil);
      setNotice('Your seats are held temporarily. Continue before the timer expires.');
      await refreshSeats(selectedShow.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to lock seats.');
      if (selectedShow) await refreshSeats(selectedShow.id).catch(() => undefined);
    } finally {
      setLocking(false);
    }
  }

  async function releaseSeats(showNotice = true) {
    if (!selectedShow || !authToken || lockedSeats.length === 0) return;
    try {
      const response = await fetch(`/api/shows/${encodeURIComponent(selectedShow.id)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ showSeatIds: lockedSeats }),
      });
      if (!response.ok) throw new Error('Could not release the held seats.');
      setLockedSeats([]);
      setLockedUntil(null);
      setSelectedSeats([]);
      await refreshSeats(selectedShow.id);
      if (showNotice) setNotice('Your seat hold has been released.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to release seats.');
    }
  }

  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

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
      {notice && <p className="booking-notice" role="status">{notice}</p>}
      {confirmedBookingCode && <p className="booking-confirmation" role="status">Booking reference: <strong>{confirmedBookingCode}</strong></p>}
      {selectedShow && <div className="seat-selection">
        <div className="seat-venue"><MapPin size={15} /><div><strong>{selectedShow.screen.theatre.name}</strong><span>{selectedShow.screen.theatre.address}</span></div><span><Clock3 size={14} /> {new Date(selectedShow.startTime).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></div>
        {loadingSeats ? <p className="booking-muted" role="status">Loading seat map…</p> : seats.length === 0 ? <p className="booking-muted">Seat layout is not available for this show.</p> : <>
          <div className="seat-legend"><span><i className="seat-dot available" /> Available</span><span><i className="seat-dot selected" /> Selected</span><span><i className="seat-dot unavailable" /> Unavailable</span></div>
          <div className="screen-label">SCREEN THIS WAY</div>
          <div className="seat-map">{groupedSeats.map(([row, rowSeats]) => <div className="seat-row" key={row}><span className="row-label">{row}</span>{rowSeats.map((seat) => <button type="button" key={seat.showSeatId} aria-label={`Seat ${seat.code}, ${seat.category.toLowerCase()}, ${seat.status.toLowerCase()}`} aria-pressed={activeIds.includes(seat.showSeatId)} disabled={seat.status !== 'AVAILABLE' && !lockedSeats.includes(seat.showSeatId)} className={`seat ${seat.category.toLowerCase()} ${seat.status.toLowerCase()} ${activeIds.includes(seat.showSeatId) ? 'chosen' : ''} ${lockedSeats.includes(seat.showSeatId) ? 'held' : ''}`} onClick={() => toggleSeat(seat)}>{seat.seatNumber}</button>)}</div>)}</div>
          <div className="seat-category-prices"><span><i className="seat-dot silver" /> Silver <b>{money(selectedShow.silverPrice)}</b></span><span><i className="seat-dot gold" /> Gold <b>{money(selectedShow.goldPrice)}</b></span><span><i className="seat-dot premium" /> Premium <b>{money(selectedShow.premiumPrice)}</b></span></div>
          <div className="seat-summary"><div><strong>{lockedSeats.length ? `${lockedSeats.length} seats held` : `${selectedSeats.length} seat${selectedSeats.length === 1 ? '' : 's'} selected`}</strong><span>{lockedSeats.length ? `Hold expires in ${formatTime(secondsRemaining)}` : selectedSeats.length ? 'Select “Lock seats” to reserve these seats temporarily.' : 'Choose up to 10 available seats.'}</span></div><strong>{money(total)}</strong></div>
          <div className="seat-actions">
            {lockedSeats.length ? <><span className="lock-countdown" role="timer">Time left: {formatTime(secondsRemaining)}</span><CheckoutButton showId={selectedShow.id} showSeatIds={lockedSeats} authToken={authToken} onHoldExtended={(expiresAt) => setLockedUntil(expiresAt)} onComplete={(bookingCode) => { setConfirmedBookingCode(bookingCode); setLockedSeats([]); setLockedUntil(null); setSelectedSeats([]); setNotice('Booking confirmed! Your reference is ' + bookingCode + '.'); void refreshSeats(selectedShow.id); }} onError={(message) => setError(message)} /><button type="button" className="secondary-button" onClick={() => void releaseSeats()} disabled={locking}>Release seats</button></>
              : <button type="button" className="primary-button" onClick={() => void lockSelectedSeats()} disabled={!selectedSeats.length || locking}>{locking ? 'Locking seats…' : authToken ? 'Lock seats & continue' : 'Sign in to lock seats'}</button>}
          </div>
          <p className="booking-note"><Armchair size={14} /> Seats are held for the configured checkout window. A successful hold is not yet a paid booking.</p>
        </>}
      </div>}
    </section>
  );
}
