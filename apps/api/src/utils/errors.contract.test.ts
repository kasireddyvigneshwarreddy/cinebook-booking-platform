import { describe, expect, it } from 'vitest';
import { AppError, BadRequestError, ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from './errors.js';

describe('API domain error contracts', () => {
  it('preserves status, code, and details on a base application error', () => {
    const details = { field: 'email' };
    const error = new AppError(422, 'Invalid entity', 'INVALID_ENTITY', details);
    expect(error).toBeInstanceOf(Error);
    expect(error.statusCode).toBe(422);
    expect(error.code).toBe('INVALID_ENTITY');
    expect(error.details).toEqual(details);
  });
  it.each([
    [new BadRequestError('bad input'), 400, 'BAD_REQUEST'],
    [new UnauthorizedError(), 401, 'UNAUTHORIZED'],
    [new ForbiddenError(), 403, 'FORBIDDEN'],
    [new NotFoundError(), 404, 'NOT_FOUND'],
    [new ConflictError('conflict'), 409, 'CONFLICT'],
  ])('maps a domain error to its stable HTTP contract', (error, status, code) => {
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(status);
    expect(error.code).toBe(code);
  });
  it('keeps conflict details available to callers', () => {
    const error = new ConflictError('Seat unavailable', { seatCodes: ['A1'] });
    expect(error.details).toEqual({ seatCodes: ['A1'] });
  });
});