import { describe, expect, it, vi } from 'vitest';
import { sendBookingConfirmationEmail } from './email.service.js';
describe('booking confirmation email adapter', () => {
  it('returns a successful mock delivery in test mode without SMTP configuration', async () => {
    const result = await sendBookingConfirmationEmail({ to: 'guest@example.com', name: 'Guest', bookingCode: 'CBTEST123', title: 'A New Dawn', venue: 'Central Cinema', showTime: '20 Dec 2026, 7:00 PM', seatsLabel: 'A1, A2', totalAmount: 520 });
    expect(result).toEqual({ delivered: true, mode: 'mock' });
  });
  it('does not log mock delivery details while running tests', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    await sendBookingConfirmationEmail({ to: 'guest@example.com', name: 'Guest', bookingCode: 'CBTEST124', title: 'A New Dawn', venue: 'Central Cinema', showTime: '20 Dec 2026, 7:00 PM', seatsLabel: 'A1', totalAmount: 260 });
    expect(info).not.toHaveBeenCalled();
    info.mockRestore();
  });
});