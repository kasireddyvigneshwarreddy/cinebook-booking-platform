import type { NextFunction, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedRequest } from './auth.js';
import { requireRole } from './auth.js';

describe('requireRole middleware', () => {
  it('allows an authenticated user with an allowed role', () => {
    const req = { user: { id: 'admin-1', email: 'admin@example.com', name: 'Admin', role: 'ADMIN' } } as AuthenticatedRequest;
    const next = vi.fn() as unknown as NextFunction;
    requireRole('ADMIN')(req, {} as Response, next);
    expect(next).toHaveBeenCalledWith();
  });
  it('rejects a user without an allowed role', () => {
    const req = { user: { id: 'customer-1', email: 'customer@example.com', name: 'Customer', role: 'CUSTOMER' } } as AuthenticatedRequest;
    const next = vi.fn();
    requireRole('ADMIN')(req, {} as Response, next as unknown as NextFunction);
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });
  it('rejects requests without an authenticated user', () => {
    const next = vi.fn();
    requireRole('ADMIN')({} as AuthenticatedRequest, {} as Response, next as unknown as NextFunction);
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
  });
});