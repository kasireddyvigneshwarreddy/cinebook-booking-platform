import { useEffect, useMemo, useState } from 'react';
import MovieDetailsPage from './components/MovieDetailsPage.js';
import AuthDialog from './components/AuthDialog.js';
import BookingHistoryPanel from './components/BookingHistoryPanel.js';
import { CalendarDays, ChevronDown, Clapperboard, MapPin, Search, Ticket, UserRound } from 'lucide-react';
import { SUPPORTED_CITIES } from '@cinebook/shared';

type Movie = {
  id: string;
  title: string;
  slug: string;
  posterUrl: string;
  durationMins: number;
  language: string;
  certificate: string;
  ratingAvg: number;
  genres: { name: string }[];
};

type ApiResponse<T> = { success: boolean; data: T };

const fallbackMovies: Movie[] = [
  { id: 'demo-1', title: 'Discover the big screen', slug: '', posterUrl: '', durationMins: 140, language: 'Explore', certificate: 'U/A', ratingAvg: 0, genres: [{ name: 'Cinema' }] },
  { id: 'demo-2', title: 'Your next story awaits', slug: '', posterUrl: '', durationMins: 125, language: 'Explore', certificate: 'U', ratingAvg: 0, genres: [{ name: 'Featured' }] },
  { id: 'demo-3', title: 'Make it a movie night', slug: '', posterUrl: '', durationMins: 150, language: 'Explore', certificate: 'U/A', ratingAvg: 0, genres: [{ name: 'Experience' }] },
];

export default function App() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [city, setCity] = useState('Hyderabad');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [selectedMovieSlug, setSelectedMovieSlug] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('cinebook-auth-token') || '');
  const [authUserName, setAuthUserName] = useState(() => localStorage.getItem('cinebook-user-name') || '');
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [showBookingHistory, setShowBookingHistory] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadMovies() {
      try {
        const response = await fetch('/api/movies?status=NOW_SHOWING&sort=popular', { signal: controller.signal });
        if (!response.ok) throw new Error('Movie service unavailable');
        const payload = (await response.json()) as ApiResponse<Movie[]>;
        setMovies(payload.data ?? []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setApiUnavailable(true);
          setMovies([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadMovies();
    return () => controller.abort();
  }, []);

  const visibleMovies = useMemo(() => {
    const query = search.trim().toLowerCase();
    return movies.filter((movie) => !query || movie.title.toLowerCase().includes(query));
  }, [movies, search]);

  if (selectedMovieSlug) {
    return <div className="app-shell"><MovieDetailsPage slug={selectedMovieSlug} onBack={() => setSelectedMovieSlug(null)} authToken={authToken} onRequestSignIn={() => setShowAuthDialog(true)} /></div>;
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#home" aria-label="CineBook home"><span className="brand-mark"><Clapperboard size={21} /></span><span>CINE<span>BOOK</span></span></a>
        <nav className="main-nav" aria-label="Main navigation"><a className="active" href="#movies">Movies</a><a href="#events">Events</a><a href="#offers">Offers</a></nav>
        <div className="header-actions">
          <label className="city-picker"><MapPin size={16} /><select aria-label="Choose city" value={city} onChange={(event) => setCity(event.target.value)}>{SUPPORTED_CITIES.map((item) => <option key={item.slug} value={item.name}>{item.name}</option>)}</select><ChevronDown size={14} /></label>
          <button className="icon-button" aria-label="Account" onClick={() => authToken ? setShowBookingHistory(true) : setShowAuthDialog(true)}><UserRound size={19} /></button>
          <button className="sign-in" onClick={() => {
            if (authToken) {
              localStorage.removeItem('cinebook-auth-token');
              localStorage.removeItem('cinebook-user-name');
              setAuthToken('');
              setAuthUserName('');
            } else setShowAuthDialog(true);
          }}>{authToken ? (authUserName ? 'Sign out' : 'Signed in') : 'Sign in'}</button>
        </div>
      </header>

      <main id="home">
        <section className="hero-section">
          <div className="hero-copy"><span className="eyebrow"><span className="eyebrow-dot" /> YOUR FRONT ROW STARTS HERE</span><h1>Stories worth<br /><span>stepping out for.</span></h1><p>Find the movies, moments, and live experiences you'll remember. Your next great night out starts with CineBook.</p><div className="hero-buttons"><a className="primary-button" href="#movies"><Ticket size={17} /> Explore movies</a><a className="secondary-button" href="#events">Discover events <span>↗</span></a></div><div className="hero-note"><span className="avatar-stack"><i>✦</i><i>●</i><i>◆</i></span><span>Good plans. Great stories. One place.</span></div></div>
          <div className="hero-art" aria-label="Cinematic spotlight artwork"><div className="poster poster-back"><span>THE<br />MOMENT</span></div><div className="poster poster-front"><span className="poster-kicker">CINEBOOK ORIGINAL</span><strong>MAKE<br />TONIGHT<br /><em>ICONIC.</em></strong><span className="poster-bottom">YOUR NEXT EXPERIENCE AWAITS</span></div><div className="orbit orbit-one" /><div className="orbit orbit-two" /><span className="floating-ticket"><Ticket size={18} /> YOUR SEAT IS WAITING</span></div>
        </section>

        <section className="discovery-section" id="movies">
          <div className="section-heading"><div><span className="eyebrow">PICK YOUR NEXT EXPERIENCE</span><h2>Now showing<span>.</span></h2><p>Big stories, bigger screens. Find your next favourite.</p></div><div className="movie-tools"><label className="search-box"><Search size={17} /><input aria-label="Search movies" placeholder="Search movies..." value={search} onChange={(event) => setSearch(event.target.value)} /></label><button className="date-button"><CalendarDays size={16} /> Today</button></div></div>
          {loading ? <div className="empty-state" role="status">Finding movies for your next night out…</div> : apiUnavailable ? <div className="empty-state"><strong>Your cinema lineup is getting ready.</strong><span>Connect the CineBook API to load live movie listings.</span></div> : visibleMovies.length === 0 ? <div className="empty-state">No movies match “{search}”. Try another title.</div> : <div className="movie-grid">{visibleMovies.map((movie) => <article className="movie-card" key={movie.id} onClick={() => movie.slug && setSelectedMovieSlug(movie.slug)} onKeyDown={(event) => { if (movie.slug && (event.key === 'Enter' || event.key === ' ')) setSelectedMovieSlug(movie.slug); }} role={movie.slug ? 'button' : undefined} tabIndex={movie.slug ? 0 : undefined}><div className="movie-poster">{movie.posterUrl ? <img src={movie.posterUrl} alt={movie.title} /> : <div className="poster-placeholder"><Clapperboard size={30} /><span>CINEBOOK</span></div>}<span className="rating">★ {movie.ratingAvg.toFixed(1)}</span></div><div className="movie-info"><h3>{movie.title}</h3><p>{movie.genres.map((genre) => genre.name).join(' · ') || movie.language} <span>•</span> {movie.durationMins} min</p><button className="book-button" disabled={!movie.slug} onClick={(event) => { event.stopPropagation(); if (movie.slug) setSelectedMovieSlug(movie.slug); }}>View movie <span>→</span></button></div></article>)}</div>}
        </section>

        <section className="event-strip" id="events"><div><span className="eyebrow">MORE THAN MOVIES</span><h2>Make memories<br />beyond the screen.</h2><p>Concerts, comedy, sports, theatre and the moments in between.</p></div><a href="#offers" className="secondary-button">Explore live events <span>↗</span></a></section>
      </main>
      {showBookingHistory && authToken && <BookingHistoryPanel authToken={authToken} onClose={() => setShowBookingHistory(false)} />}
      {showAuthDialog && <AuthDialog onClose={() => setShowAuthDialog(false)} onAuthenticated={(token, user) => {
        localStorage.setItem('cinebook-auth-token', token);
        localStorage.setItem('cinebook-user-name', user.name);
        setAuthToken(token);
        setAuthUserName(user.name);
        setShowAuthDialog(false);
      }} />}
      <footer className="site-footer"><a className="brand" href="#home"><span className="brand-mark"><Clapperboard size={18} /></span><span>CINE<span>BOOK</span></span></a><span>Made for nights worth remembering.</span><span>© {new Date().getFullYear()} CineBook</span></footer>
    </div>
  );
}
