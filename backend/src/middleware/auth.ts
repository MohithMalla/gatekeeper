import { Request, Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../utils/jwt.js';
import { dbStore } from '../services/dbStore.js';
import { UserRole, Profile } from '../types/models.js';
import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase.js';

export interface AuthenticatedRequest extends Request {
  user?: Profile;
  tokenPayload?: TokenPayload;
}

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Authentication required: Missing or malformed Bearer token',
    });
    return;
  }

  const token = authHeader.substring(7).trim();

  try {
    // 1. Try local verified JWT token first (for demo accounts and instant test execution)
    try {
      const payload = verifyToken(token);
      const profile = dbStore.profiles.get(payload.sub);
      if (profile) {
        req.user = profile;
        req.tokenPayload = payload;
        next();
        return;
      }
    } catch {
      // Not a local JWT token, fall through to Supabase Auth verification
    }

    // 2. If Supabase is configured, verify with Supabase Auth session
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data?.user) {
        // Fetch profile
        let profile = dbStore.profiles.get(data.user.id);
        if (!profile) {
          const { data: dbProfile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();
          if (dbProfile) {
            profile = dbProfile as Profile;
            dbStore.profiles.set(profile.id, profile);
          }
        }

        if (profile) {
          req.user = profile;
          next();
          return;
        }
      }
    }

    res.status(401).json({ success: false, error: 'Invalid or expired session token' });
  } catch (err: any) {
    res.status(401).json({
      success: false,
      error: 'Invalid or expired token',
      details: err.message,
    });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      // Log refusal in audit log
      dbStore.appendAuditLog({
        actor_id: req.user.id,
        actor_role: req.user.role,
        actor_email: req.user.email,
        action: 'UNAUTHORIZED_ACCESS_ATTEMPT',
        target_type: 'ENDPOINT',
        target_id: req.originalUrl,
        outcome: 'DENIED',
        reason: `Role ${req.user.role} is not permitted for this endpoint. Required: ${allowedRoles.join(', ')}`,
        details: { method: req.method, path: req.path },
        ip_address: req.ip,
        user_agent: req.get('user-agent'),
      });

      res.status(403).json({
        success: false,
        error: `Forbidden: Access restricted to ${allowedRoles.join(' or ')}`,
        userRole: req.user.role,
      });
      return;
    }

    next();
  };
}
