import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UserRole, Profile } from '../types/models.js';

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  full_name: string;
  organization: string;
  shift?: string | null;
}

export function generateToken(profile: Profile): string {
  const payload: TokenPayload = {
    sub: profile.id,
    email: profile.email,
    role: profile.role,
    full_name: profile.full_name,
    organization: profile.organization,
    shift: profile.shift,
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: '8h',
    issuer: 'gatekeeper-kvwb',
  });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: 'gatekeeper-kvwb',
  }) as TokenPayload;
}
