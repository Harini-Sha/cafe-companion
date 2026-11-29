import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config';
import { store } from '../store/store';
import type { Cafe, Role } from '../types';

export interface TokenClaims {
  sub: string; // session id (customer) or staff id
  cafeId: string;
  role: Role;
  userId?: string; // signed-in customer account
}

export const signToken = (claims: TokenClaims, ttl: string = '12h') =>
  jwt.sign(claims, config.jwtSecret, { expiresIn: ttl } as jwt.SignOptions);

export function verifyToken(token: string): TokenClaims | null {
  try { return jwt.verify(token, config.jwtSecret) as TokenClaims; } catch { return null; }
}

export class HttpError extends Error {
  constructor(public status: number, message: string, public code = 'error') { super(message); }
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { cafe?: Cafe; auth?: TokenClaims }
  }
}

/** Resolves the tenant from the :slug route param. */
export function tenant(req: Request, _res: Response, next: NextFunction) {
  const cafe = store.cafeBySlug(req.params.slug);
  if (!cafe) return next(new HttpError(404, 'Café not found', 'cafe_not_found'));
  req.cafe = cafe;
  next();
}

function readBearer(req: Request) {
  const h = req.headers.authorization;
  return h?.startsWith('Bearer ') ? verifyToken(h.slice(7)) : null;
}

/** Requires a token that belongs to the resolved tenant and has one of the roles. */
export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  const claims = readBearer(req);
  if (!claims) return next(new HttpError(401, 'Please start a café session or sign in.', 'unauthenticated'));
  if (!roles.includes(claims.role)) return next(new HttpError(403, 'You do not have access to this.', 'forbidden'));
  if (req.cafe && claims.cafeId !== req.cafe.id) return next(new HttpError(403, 'This token belongs to another café.', 'tenant_mismatch'));
  req.auth = claims;
  next();
};

export const optionalAuth = (req: Request, _res: Response, next: NextFunction) => {
  const claims = readBearer(req);
  if (claims && (!req.cafe || claims.cafeId === req.cafe.id)) req.auth = claims;
  next();
};
