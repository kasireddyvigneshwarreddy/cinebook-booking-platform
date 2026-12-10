import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CheckoutButton from './CheckoutButton.js';
describe('CheckoutButton empty selection', () => {
  it('keeps payment checkout disabled when the seat selection is empty', () => {
    render(<CheckoutButton showId="show-1" showSeatIds={[]} authToken="customer-token" onComplete={vi.fn()} onError={vi.fn()} />);
    expect(screen.getByRole('button', { name: /proceed to payment/i })).toBeDisabled();
  });
});