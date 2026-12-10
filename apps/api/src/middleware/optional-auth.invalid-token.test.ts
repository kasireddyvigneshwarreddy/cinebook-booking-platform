import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedRequest } from './auth.js';
import { optionalAuth } from './auth.js';

describe('optional authentication invalid token behavior', () => {
  it('continues as an anonymous request when the bearer token is malformed', async () => {
    const req = { headers: { authorization: 'Bearer not-a-valid-token' } } as AuthenticatedRequest;
    const next = vi.fn();
    await optionalAuth(req, {} as Response, next);
    expect(req.user).toBeUndefined();
    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });
});