import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('bcryptjs', () => ({ compare: vi.fn(), hash: vi.fn() }));
vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    activityLog: { create: vi.fn() },
  },
}));

import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
import * as bcrypt from 'bcryptjs';

describe('Login security cases', () => {
  const app = createApp();
  beforeEach(() => vi.clearAllMocks());

  it('uses the same unauthorized response for an unknown email', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null as never);

    const response = await request(app).post('/api/auth/login').send({
      email: 'unknown@example.com',
      password: 'Password@123',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(response.body.error.message).toBe('Invalid email or password');
    expect(bcrypt.compare).not.toHaveBeenCalled();
  });

  it('rejects inactive accounts before comparing the password', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 'user-inactive',
      email: 'inactive@example.com',
      passwordHash: 'stored-hash',
      isActive: false,
      role: { name: 'CUSTOMER' },
    } as never);

    const response = await request(app).post('/api/auth/login').send({
      email: 'inactive@example.com',
      password: 'Password@123',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Invalid email or password');
    expect(bcrypt.compare).not.toHaveBeenCalled();
    expect(prisma.activityLog.create).not.toHaveBeenCalled();
  });

  it('rejects an incorrect password without recording a login audit event', async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: 'user-1',
      email: 'customer@example.com',
      passwordHash: 'stored-hash',
      isActive: true,
      role: { name: 'CUSTOMER' },
    } as never);
    vi.mocked(bcrypt.compare).mockResolvedValueOnce(false as never);

    const response = await request(app).post('/api/auth/login').send({
      email: 'customer@example.com',
      password: 'WrongPassword',
    });

    expect(response.status).toBe(401);
    expect(bcrypt.compare).toHaveBeenCalledWith('WrongPassword', 'stored-hash');
    expect(prisma.activityLog.create).not.toHaveBeenCalled();
  });
});