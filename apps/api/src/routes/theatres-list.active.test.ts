import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../lib/prisma.js', () => ({ prisma: { theatre: { findMany: vi.fn(), findFirst: vi.fn() } } }));
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';
describe('theatre list defaults', () => {
  beforeEach(() => vi.clearAllMocks());
  it('lists active theatres alphabetically when no city is selected', async () => {
    vi.mocked(prisma.theatre.findMany).mockResolvedValueOnce([] as never);
    const response = await request(createApp()).get('/api/theatres');
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(prisma.theatre.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true }, orderBy: { name: 'asc' } }));
  });
});