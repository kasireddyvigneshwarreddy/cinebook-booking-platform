import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Clock3, PlayCircle, Star, Users } from 'lucide-react';
import ShowtimeBookingPanel from './ShowtimeBookingPanel.js';

type CastMember = { id: string; name: string; roleType: string; characterName?: string | null; imageUrl?: string | null };
type MovieReview = { id: string; rating: number; title?: string | null; comment: string; createdAt: string; user: { name: string; avatarUrl?: string | null } };
type MovieDetails = {
  id: string; title: string; slug: string; synopsis: string; posterUrl: string; bannerUrl?: string | null;
  trailerUrl?: string | null; durationMins: number; language: string; formats: string[]; certificate: string;
  releaseDate: string; status: string; ratingAvg: number; ratingCount: number;
  genres: { id: string; name: string }[]; cast: CastMember[]; reviews: MovieReview[];
};
type Props = { slug: string; onBack: () => void; authToken: string; onRequestSignIn: () => void };

export default function MovieDetailsPage({ slug, onBack, authToken, onRequestSignIn }: Props) {
  const [movie, setMovie] = useState<MovieDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function loadDetails() {
      setLoading(true);
      setError('');
      try {
        const response = await fetch(`/api/movies/${encodeURIComponent(slug)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 404 ? 'We could not find this movie.' : 'Movie details are temporarily unavailable.');
        const payload = (await response.json()) as { success: boolean; data: MovieDetails };
        if (!payload.success || !payload.data) throw new Error('The movie response was invalid.');
        setMovie(payload.data);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Something went wrong.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadDetails();
    return () => controller.abort();
  }, [slug]);

  if (loading) return <section className="detail-state" role="status">Loading movie details…</section>;
  if (error || !movie) return <section className="detail-state"><p>{error || 'Movie details are unavailable.'}</p><button className="secondary-button" onClick={onBack}><ArrowLeft size={16} /> Back to movies</button></section>;

  return (
    <main className="movie-detail-page">
      <button className="detail-back" onClick={onBack}><ArrowLeft size={16} /> Back to movies</button>
      <section className="detail-hero" style={{ backgroundImage: movie.bannerUrl ? `linear-gradient(90deg,rgba(9,9,11,.98),rgba(9,9,11,.75) 55%,rgba(9,9,11,.4)),url("${movie.bannerUrl}")` : undefined }}>
        <div className="detail-poster">{movie.posterUrl && <img src={movie.posterUrl} alt={`${movie.title} poster`} />}</div>
        <div className="detail-copy">
          <span className="eyebrow">CINEBOOK MOVIE GUIDE</span>
          <h1>{movie.title}</h1>
          <div className="detail-meta"><span><Star size={15} fill="currentColor" /> {movie.ratingAvg.toFixed(1)} <small>({movie.ratingCount} ratings)</small></span><span><Clock3 size={15} /> {movie.durationMins} min</span><span>{movie.certificate}</span></div>
          <div className="detail-tags">{movie.genres.map((genre) => <span key={genre.id}>{genre.name}</span>)}<span>{movie.language}</span>{movie.formats.map((format) => <span key={format}>{format}</span>)}</div>
          <p className="detail-synopsis">{movie.synopsis}</p>
          <p className="detail-release"><CalendarDays size={15} /> Released {new Date(movie.releaseDate).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          {movie.trailerUrl && <a className="primary-button" href={movie.trailerUrl} target="_blank" rel="noreferrer"><PlayCircle size={17} /> Watch trailer</a>}
        </div>
      </section>
      <ShowtimeBookingPanel movieId={movie.id} authToken={authToken} onRequestSignIn={onRequestSignIn} />
      <section className="detail-section"><div className="detail-section-heading"><div><span className="eyebrow">THE PEOPLE BEHIND THE STORY</span><h2>Cast & crew</h2></div><span className="detail-count"><Users size={15} /> {movie.cast.length} credits</span></div>
        {movie.cast.length ? <div className="cast-grid">{movie.cast.map((person) => <article className="cast-card" key={person.id}>{person.imageUrl ? <img src={person.imageUrl} alt={person.name} /> : <div className="cast-avatar">{person.name.slice(0, 1).toUpperCase()}</div>}<strong>{person.name}</strong><span>{person.characterName || person.roleType.replaceAll('_', ' ').toLowerCase()}</span></article>)}</div> : <p className="detail-muted">Cast information will be added soon.</p>}
      </section>
      <section className="detail-section review-section"><div className="detail-section-heading"><div><span className="eyebrow">AUDIENCE VOICES</span><h2>Viewer reviews</h2></div><span className="detail-count"><Star size={15} /> {movie.ratingCount} ratings</span></div>
        {movie.reviews.length ? <div className="review-grid">{movie.reviews.map((review) => <article className="review-card" key={review.id}><div className="review-top"><strong>{review.user.name}</strong><span>★ {review.rating}/5</span></div>{review.title && <h3>{review.title}</h3>}<p>{review.comment}</p><time>{new Date(review.createdAt).toLocaleDateString()}</time></article>)}</div> : <p className="detail-muted">No reviews yet. Be the first to share your experience after watching.</p>}
      </section>
    </main>
  );
}
