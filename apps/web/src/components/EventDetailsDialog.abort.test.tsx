import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import EventDetailsDialog from './EventDetailsDialog.js';

afterEach(() => vi.restoreAllMocks());

describe('EventDetailsDialog request lifecycle', () => {
  it('aborts the pending event request when the dialog is unmounted', async () => {
    let signal: AbortSignal | undefined;
    vi.stubGlobal('fetch', vi.fn((_url: RequestInfo | URL, options?: RequestInit) => {
      signal = options?.signal as AbortSignal | undefined;
      return new Promise<Response>(() => undefined);
    }));
    const view = render(<EventDetailsDialog slug="summer-festival" onClose={vi.fn()} authToken="" onRequestSignIn={vi.fn()} />);
    await waitFor(() => expect(signal).toBeDefined());
    expect(signal?.aborted).toBe(false);
    view.unmount();
    expect(signal?.aborted).toBe(true);
  });
});