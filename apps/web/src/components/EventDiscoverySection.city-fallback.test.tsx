import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import EventDiscoverySection from './EventDiscoverySection.js';

afterEach(() => vi.restoreAllMocks());

describe('EventDiscoverySection city fallback', () => {
  it('uses the default city slug when the selected city is not in the supported list', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: [], pagination: { page: 1, limit: 8, hasMore: false } }),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<EventDiscoverySection city="Unlisted City" authToken="" onRequestSignIn={vi.fn()} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toContain('citySlug=hyderabad');
  });
});