import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: { user: { update: vi.fn() }, activityLog: { create: vi.fn() } },
}));
vi.mock('../middleware/auth.js', () => ({
  requireAuth: (req: { user?: unknown }, _res: unknown, next: () => void) => {
    req.user = { id: 'customer-1', email: 'customer@example.com', name: 'Customer', role: 'CUSTOMER' };
    next();
  },
  optionalAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
  signAuthToken: vi.fn(() => 'test-token'),
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Profile update route', () => {
  const app = createApp();
  beforeEach(() => vi.clearAllMocks());

  it('updates only the signed-in customer profile fields', async () => {
    vi.mocked(prisma.user.update).mockResolvedValueOnce({
      id: 'customer-1', name: 'Updated Customer', email: 'customer@example.com',
      phone: '9876543210', avatarUrl: null, referralCode: 'CINE123',
      preferredCityId: null, role: { name: 'CUSTOMER' }, preferredCity: null,
    } as never);

    const response = await request(app).patch('/api/auth/profile').send({
      name: ' Updated Customer ', phone: '9876543210',
    });

    expect(response.status).toBe(200);
    expect(response.body.data.name).toBe('Updated Customer');
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'customer-1' },
      data: { name: 'Updated Customer', phone: '9876543210' },
      include: { role: true, preferredCity: true },
    });
  });

  it('rejects malformed avatar URLs before updating the profile', async () => {
    const response = await request(app).patch('/api/auth/profile').send({
      avatarUrl: 'not-a-url',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});