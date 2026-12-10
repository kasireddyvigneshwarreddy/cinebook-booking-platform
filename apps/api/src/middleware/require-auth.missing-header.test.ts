import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedRequest } from './auth.js';
import { requireAuth } from './auth.js';

describe('required authentication missing credentials', () => {
  it('passes a stable unauthorized error to the error pipeline', async () => {
    const req = { headers: {} } as AuthenticatedRequest;
    const next = vi.fn();
    await requireAuth(req, {} as Response, next);
    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0][0]).toMatchObject({
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Valid authorization token is required',
    });
  });
});