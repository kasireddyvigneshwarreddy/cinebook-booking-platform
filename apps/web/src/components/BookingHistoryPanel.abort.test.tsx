import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import BookingHistoryPanel from './BookingHistoryPanel.js';

afterEach(() => vi.restoreAllMocks());

describe('BookingHistoryPanel request lifecycle', () => {
  it('aborts the previous request when the authentication token changes', async () => {
    const requests: AbortSignal[] = [];
    vi.stubGlobal('fetch', vi.fn((_url: RequestInfo | URL, options?: RequestInit) => {
      if (options?.signal) requests.push(options.signal as AbortSignal);
      return new Promise<Response>(() => undefined);
    }));
    const view = render(<BookingHistoryPanel authToken="first-token" onClose={vi.fn()} />);
    await waitFor(() => expect(requests).toHaveLength(1));
    view.rerender(<BookingHistoryPanel authToken="second-token" onClose={vi.fn()} />);
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[0].aborted).toBe(true);
    expect(requests[1].aborted).toBe(false);
    view.unmount();
    expect(requests[1].aborted).toBe(true);
  });
});