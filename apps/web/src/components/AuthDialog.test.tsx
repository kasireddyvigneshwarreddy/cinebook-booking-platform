import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import AuthDialog from './AuthDialog.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AuthDialog', () => {
  it('submits credentials and returns the issued session token', async () => {
    const onAuthenticated = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { token: 'signed-token', user: { id: 'u1', name: 'Asha', email: 'asha@example.com', role: 'CUSTOMER' } } }),
    }));
    render(<AuthDialog onAuthenticated={onAuthenticated} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'asha@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'secure-password' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in securely/i }));
    expect(await screen.findByRole('heading', { name: /sign in to cinebook/i })).toBeInTheDocument();
    expect(onAuthenticated).toHaveBeenCalledWith('signed-token', expect.objectContaining({ name: 'Asha' }));
  });

  it('shows an API error without authenticating', async () => {
    const onAuthenticated = vi.fn();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ success: false, error: { message: 'Invalid email or password' } }),
    }));
    render(<AuthDialog onAuthenticated={onAuthenticated} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'wrong@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in securely/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
    expect(onAuthenticated).not.toHaveBeenCalled();
  });
});
