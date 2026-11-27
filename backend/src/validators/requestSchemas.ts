import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Valid email address required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const createRequestSchema = z.object({
  asset_id: z.string().uuid('Valid asset UUID required'),
  reason: z.string().min(5, 'Reason must be at least 5 characters'),
  start_time: z.string().datetime({ message: 'start_time must be a valid ISO-8601 UTC timestamp' }),
  duration_minutes: z
    .number({ invalid_type_error: 'duration_minutes must be a number' })
    .int('duration_minutes must be an integer')
    .min(15, 'Minimum duration is 15 minutes (R1)')
    .max(240, 'Maximum duration is 240 minutes (R1)'),
});

export const approveRequestSchema = z.object({
  comments: z.string().optional(),
});

export const rejectRequestSchema = z.object({
  reason: z.string().min(3, 'A clear rejection reason of at least 3 characters is mandatory'),
});

export const revokeGrantSchema = z.object({
  reason: z.string().min(3, 'A clear revocation reason of at least 3 characters is mandatory'),
});

export const checkValiditySchema = z.object({
  at_time: z.string().datetime().optional(),
});
