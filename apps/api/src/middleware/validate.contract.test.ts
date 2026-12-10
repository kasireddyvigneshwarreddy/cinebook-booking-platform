import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { describe, expect, it, vi } from 'vitest';
import { validateBody, validateQuery } from './validate.js';

describe('request validation middleware', () => {
  it('replaces a body with its parsed and normalized value', () => {
    const req = { body: { name: '  CineBook  ' } } as Request;
    const next = vi.fn() as unknown as NextFunction;
    validateBody(z.object({ name: z.string().trim() }))(req, {} as Response, next);
    expect(req.body).toEqual({ name: 'CineBook' });
    expect(next).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledWith();
  });
  it('passes a Zod error to next when a body is invalid', () => {
    const req = { body: { quantity: 0 } } as Request;
    const next = vi.fn();
    validateBody(z.object({ quantity: z.number().int().min(1) }))(req, {} as Response, next);
    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0][0]).toBeInstanceOf(z.ZodError);
  });
  it('normalizes query values using the supplied schema', () => {
    const req = { query: { page: '3' } } as unknown as Request;
    const next = vi.fn() as unknown as NextFunction;
    validateQuery(z.object({ page: z.coerce.number().int().positive() }))(req, {} as Response, next);
    expect(req.query).toEqual({ page: 3 });
    expect(next).toHaveBeenCalledOnce();
  });
});