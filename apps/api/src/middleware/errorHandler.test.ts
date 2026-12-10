import type { NextFunction, Request, Response } from 'express';
import { ZodError, z } from 'zod';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler, notFoundHandler } from './errorHandler.js';
import { BadRequestError } from '../utils/errors.js';

function responseMock() {
  const response = {
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  return response;
}

describe('API error handlers', () => {
  it('serializes Zod validation issues with a stable error code', () => {
    const parsed = z.object({ email: z.string().email() }).safeParse({ email: 'invalid' });
    if (parsed.success) throw new Error('Expected invalid email');
    const response = responseMock();

    errorHandler(parsed.error as ZodError, {} as Request, response as unknown as Response, vi.fn() as NextFunction);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      success: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', message: 'Invalid request data' }),
    }));
  });

  it('preserves application error status, code, and details', () => {
    const response = responseMock();
    const error = new BadRequestError('Invalid seat selection', { seatId: 'seat-1' });

    errorHandler(error, {} as Request, response as unknown as Response, vi.fn() as NextFunction);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: { code: 'BAD_REQUEST', message: 'Invalid seat selection', details: { seatId: 'seat-1' } },
    });
  });

  it('uses a generic message for unexpected production errors', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = responseMock();

    try {
      errorHandler(new Error('database password leaked'), {} as Request, response as unknown as Response, vi.fn() as NextFunction);
      expect(response.status).toHaveBeenCalledWith(500);
      expect(response.json).toHaveBeenCalledWith({
        success: false,
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' },
      });
    } finally {
      process.env.NODE_ENV = previous;
      errorLog.mockRestore();
    }
  });

  it('includes the requested method and path in not-found responses', () => {
    const response = responseMock();
    notFoundHandler({ method: 'GET', originalUrl: '/api/missing' } as Request, response as unknown as Response);

    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route GET /api/missing not found' },
    });
  });
});