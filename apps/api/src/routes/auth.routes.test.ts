import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    role: {
      findUnique: vi.fn(),
    },
    activityLog: {
      create: vi.fn(),
    },
  },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Auth routes', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated GET /api/auth/me', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('validates registration payload before hitting DB', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('registers a new customer and returns JWT + user profile', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.role.findUnique).mockResolvedValueOnce({
      id: 'role-cust',
      name: 'CUSTOMER',
      description: 'Customer',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(prisma.user.create).mockResolvedValueOnce({
      id: 'user-1',
      name: 'Vignesh Reddy',
      email: 'vignesh@example.com',
      phone: null,
      passwordHash: 'hashed',
      avatarUrl: null,
      roleId: 'role-cust',
      preferredCityId: null,
      referralCode: 'VIGN123456',
      referredByUserId: null,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      role: { name: 'CUSTOMER' },
    } as never);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Vignesh Reddy',
      email: 'vignesh@example.com',
      password: 'Password@123',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('CUSTOMER');
  });
});
