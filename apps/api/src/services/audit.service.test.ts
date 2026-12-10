import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/prisma.js', () => ({
  prisma: { activityLog: { create: vi.fn() } },
}));

import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from './audit.service.js';

describe('recordAuditLog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('persists nullable audit fields as explicit null values', async () => {
    vi.mocked(prisma.activityLog.create).mockResolvedValueOnce({ id: 'log-1' } as never);

    await recordAuditLog({ action: 'USER_LOGIN', entityType: 'User' });

    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: {
        actorId: null,
        action: 'USER_LOGIN',
        entityType: 'User',
        entityId: null,
        ipAddress: null,
        metadata: undefined,
      },
    });
  });

  it('persists actor, entity, IP address, and metadata when supplied', async () => {
    const metadata = { source: 'web', attempt: 2 };
    await recordAuditLog({
      actorId: 'user-1', action: 'PROFILE_UPDATED', entityType: 'User',
      entityId: 'user-1', ipAddress: '127.0.0.1', metadata,
    });

    expect(prisma.activityLog.create).toHaveBeenCalledWith({
      data: {
        actorId: 'user-1', action: 'PROFILE_UPDATED', entityType: 'User',
        entityId: 'user-1', ipAddress: '127.0.0.1', metadata,
      },
    });
  });

  it('does not throw when audit storage is unavailable', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(prisma.activityLog.create).mockRejectedValueOnce(new Error('database offline'));

    await expect(recordAuditLog({ action: 'USER_LOGOUT', entityType: 'User' })).resolves.toBeUndefined();
    expect(warning).toHaveBeenCalled();
    warning.mockRestore();
  });
});