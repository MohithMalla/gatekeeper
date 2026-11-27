import dotenv from 'dotenv';
import path from 'path';

// Try backend/.env first, then root .env
dotenv.config({ path: path.resolve(process.cwd(), 'backend', '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const env = {
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',
  SUPABASE_URL: process.env.SUPABASE_URL || 'https://mock.supabase.co',
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || 'mock-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || 'mock-service-role-key',
  JWT_SECRET: process.env.JWT_SECRET || 'gatekeeper-kvwb-super-secret-jwt-key-2026',
  EXPIRY_INTERVAL_MS: parseInt(process.env.EXPIRY_INTERVAL_MS || '30000', 10),
  IS_TEST: process.env.NODE_ENV === 'test',
};
