import type { NextFunction, Request, Response } from 'express';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorHandler } from './errorHandler.js';

describe('production API error sanitization', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    vi.restoreAllMocks();
  });
  it('returns a generic message instead of leaking an internal exception', () => {
    process.env.NODE_ENV = 'production';
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
    errorHandler(new Error('database password leaked'), {} as Request, response, vi.fn() as NextFunction);
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' },
    });
    expect(JSON.stringify(vi.mocked(response.json).mock.calls[0][0])).not.toContain('database password');
  });
});