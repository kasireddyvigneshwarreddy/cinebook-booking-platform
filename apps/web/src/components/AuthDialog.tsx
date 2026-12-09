import { useState, type FormEvent } from 'react';
import { X, LockKeyhole } from 'lucide-react';

type User = { id: string; name: string; email: string; role: string };
type Props = { onAuthenticated: (token: string, user: User) => void; onClose: () => void };

export default function AuthDialog({ onAuthenticated, onClose }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const payload = await response.json() as {
        success: boolean;
        data?: { token: string; user: User };
        message?: string;
        error?: { message?: string };
      };
      if (!response.ok || !payload.success || !payload.data) {
        throw new Error(payload.error?.message || payload.message || 'Unable to sign in. Check your details and try again.');
      }
      onAuthenticated(payload.data.token, payload.data.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" type="button" aria-label="Close sign in" onClick={onClose}><X size={18} /></button>
        <span className="auth-icon"><LockKeyhole size={22} /></span>
        <span className="eyebrow">WELCOME BACK</span>
        <h2 id="auth-title">Sign in to CineBook</h2>
        <p>Sign in to temporarily reserve your selected seats and continue booking.</p>
        <form onSubmit={(event) => void submit(event)}>
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
        </form>
      </section>
    </div>
  );
}
