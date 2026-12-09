import crypto from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import type { UserRoleName } from '@cinebook/shared';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest, requireAuth, signAuthToken } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/audit.service.js';
import { sendPasswordResetEmail } from '../services/email.service.js';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../utils/errors.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(8).max(20).optional(),
  password: z.string().min(8).max(128),
  referralCode: z.string().trim().max(24).optional(),
  preferredCityId: z.string().uuid().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().min(8).max(20).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  preferredCityId: z.string().uuid().nullable().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

function buildReferralCode(name: string): string {
  const prefix = name.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || 'CINE';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}${suffix}`;
}

router.post('/register', authLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const { name, email, phone, password, referralCode, preferredCityId } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return next(new ConflictError('An account with this email already exists'));
    }

    const customerRole = await prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
    if (!customerRole) {
      return next(new BadRequestError('Customer role is not seeded'));
    }

    let referredByUserId: string | null = null;
    if (referralCode) {
      const referrer = await prisma.user.findUnique({ where: { referralCode } });
      if (referrer) {
        referredByUserId = referrer.id;
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone: phone ?? null,
        passwordHash,
        roleId: customerRole.id,
        preferredCityId: preferredCityId ?? null,
        referralCode: buildReferralCode(name),
        referredByUserId,
      },
      include: { role: true },
    });

    const role = user.role.name as UserRoleName;
    const token = signAuthToken({ sub: user.id, email: user.email, role });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          role,
          referralCode: user.referralCode,
          preferredCityId: user.preferredCityId,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      return next(new UnauthorizedError('Invalid email or password'));
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return next(new UnauthorizedError('Invalid email or password'));
    }

    const role = user.role.name as UserRoleName;
    const token = signAuthToken({ sub: user.id, email: user.email, role });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    return res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          role,
          referralCode: user.referralCode,
          preferredCityId: user.preferredCityId,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
  await recordAuditLog({
    actorId: req.user?.id,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: req.user?.id,
    ipAddress: req.ip,
  });
  return res.json({ success: true, message: 'Logged out successfully' });
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { role: true, preferredCity: true, _count: { select: { referrals: true } } },
    });
    if (!user) return next(new NotFoundError('User not found'));

    return res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: user.role.name,
        referralCode: user.referralCode,
        referralCount: user._count.referrals,
        preferredCityId: user.preferredCityId,
        preferredCity: user.preferredCity,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profile', requireAuth, validateBody(updateProfileSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: req.body,
      include: { role: true, preferredCity: true },
    });
    return res.json({
      success: true,
      data: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        avatarUrl: updated.avatarUrl,
        role: updated.role.name,
        referralCode: updated.referralCode,
        preferredCityId: updated.preferredCityId,
        preferredCity: updated.preferredCity,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/password', requireAuth, validateBody(changePasswordSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) return next(new NotFoundError('User not found'));

    const matches = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
    if (!matches) {
      return next(new BadRequestError('Current password is incorrect'));
    }

    const passwordHash = await bcrypt.hash(req.body.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    return res.json({ success: true, message: 'Password updated successfully' });
  } catch (err) {
    return next(err);
  }
});

router.post('/forgot-password', authLimiter, validateBody(forgotSchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const resetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash,
          resetTokenExpiresAt: new Date(Date.now() + 3600 * 1000),
        },
      });
      await sendPasswordResetEmail(user.email, user.name, rawToken);
    }
    return res.json({
      success: true,
      message: 'If an account matches that email, a password reset link has been sent.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', authLimiter, validateBody(resetSchema), async (req, res, next) => {
  try {
    const resetTokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');
    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash,
        resetTokenExpiresAt: { gt: new Date() },
      },
    });
    if (!user) {
      return next(new BadRequestError('Reset token is invalid or expired'));
    }

    const passwordHash = await bcrypt.hash(req.body.newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    return res.json({ success: true, message: 'Password has been reset successfully' });
  } catch (err) {
    return next(err);
  }
});

export const authRouter = router;
