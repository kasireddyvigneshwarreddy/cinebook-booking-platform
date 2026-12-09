import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CineBook customer discovery', () => {
  it('renders the main navigation and cinematic hero', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<App />);
    expect(screen.getByRole('navigation', { name: /main navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /stories worth stepping out for/i })).toBeInTheDocument();
    expect(await screen.findByText(/your cinema lineup is getting ready/i)).toBeInTheDocument();
  });

  it('allows visitors to change their selected city', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByRole('combobox', { name: /choose city/i }), 'Guntur');
    expect(screen.getByRole('combobox', { name: /choose city/i })).toHaveValue('Guntur');
  });
});
