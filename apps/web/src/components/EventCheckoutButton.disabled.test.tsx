import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EventCheckoutButton from './EventCheckoutButton.js';

describe('EventCheckoutButton quantity boundary', () => {
  it('disables the payment action when ticket quantity is zero', () => {
    render(<EventCheckoutButton eventId="event-1" eventTitle="Festival" ticketId="ticket-1" ticketName="General" quantity={0} authToken="token" onComplete={vi.fn()} onError={vi.fn()} />);
    expect(screen.getByRole('button', { name: /continue to secure payment/i })).toBeDisabled();
  });
});