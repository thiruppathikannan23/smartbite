import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config.js';

export interface AuthPayload {
  userId: string;
  role: 'student' | 'staff' | 'admin';
  outletId?: string | null;
}

export interface AuthedRequest extends Request {
  user?: AuthPayload;
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthPayload {
  return jwt.verify(token, JWT_SECRET) as AuthPayload;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const raw = header?.startsWith('Bearer ') ? header.slice(7) : queryToken;

  if (!raw) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  try {
    req.user = verifyToken(raw);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const raw = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (raw) {
    try {
      req.user = verifyToken(raw);
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

/** Outlet accounts may only work with their own outlet. Admins may work with any. */
export function canAccessOutlet(user: AuthPayload, outletId: string): boolean {
  return user.role === 'admin' || (user.role === 'staff' && user.outletId === outletId);
}

export function requireOwnOutlet(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || !canAccessOutlet(req.user, String(req.params.id))) {
    res.status(403).json({ error: 'This account can only manage its own outlet' });
    return;
  }
  next();
}

export function requireRole(...roles: Array<'student' | 'staff' | 'admin'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}
