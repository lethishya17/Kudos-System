import 'dotenv/config';
import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    SESSION_SECRET: z
      .string()
      .min(16, 'SESSION_SECRET must be at least 16 characters')
      .default('dev-only-secret-change-in-production-32chars'),
    AUTH_MODE: z.enum(['dev', 'sso']).default('dev'),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.AUTH_MODE === 'dev') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AUTH_MODE'],
          message: 'AUTH_MODE="dev" is strictly forbidden in production.',
        });
      }
      if (data.SESSION_SECRET === 'dev-only-secret-change-in-production-32chars') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['SESSION_SECRET'],
          message: 'Production requires a non-default SESSION_SECRET.',
        });
      }
    }
  });

export const env = envSchema.parse(process.env);

/** Development login/switcher is strictly disabled in production regardless of flags. */
export const isDevAuthEnabled = (): boolean =>
  env.NODE_ENV !== 'production' && env.AUTH_MODE === 'dev';
