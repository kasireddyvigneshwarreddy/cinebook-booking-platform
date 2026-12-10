import { describe, expect, it } from 'vitest';
import { signAuthToken, verifyAuthToken } from './auth.js';

describe('authentication token helpers', () => {
  it('round-trips the subject, email, and role claims', () => {
    const claims = { sub: 'customer-123', email: 'customer@example.com', role: 'CUSTOMER' as const };
    expect(verifyAuthToken(signAuthToken(claims))).toMatchObject(claims);
  });
  it('rejects malformed and tampered tokens', () => {
    expect(() => verifyAuthToken('not-a-jwt')).toThrow();
    const token = signAuthToken({ sub: 'customer-123', email: 'customer@example.com', role: 'CUSTOMER' });
    expect(() => verifyAuthToken(token.slice(0, -2) + 'xx')).toThrow();
  });
});