import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRoleName } from '@cinebook/shared';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRoleName;
}

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    role: UserRoleName;
  };
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  return jwt.verify(token, env.jwtSecret) as AuthTokenPayload;
}

async function resolveUserFromHeader(authHeader?: string) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const decoded = verifyAuthToken(token);
  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: { role: true },
  });
  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role.name as UserRoleName,
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  try {
    const user = await resolveUserFromHeader(req.headers.authorization);
    if (!user) {
      return next(new UnauthorizedError('Valid authorization token is required'));
    }
    req.user = user;
    return next();
  } catch {
    return next(new UnauthorizedError('Invalid or expired authorization token'));
  }
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  try {
    const user = await resolveUserFromHeader(req.headers.authorization);
    if (user) {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional tokens
  }
  return next();
}

export function requireRole(...allowedRoles: UserRoleName[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('You do not have permission to perform this action'));
    }
    return next();
  };
}
