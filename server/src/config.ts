import { z } from 'zod';

const environment = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(2567),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  ALLOWED_ORIGINS: z.string().min(1),
  ROOM_CAPACITY: z.coerce.number().int().min(2).max(32).default(16),
  SIMULATION_HZ: z.coerce.number().int().min(10).max(60).default(30),
  PATCH_HZ: z.coerce.number().int().min(5).max(30).default(20),
  INTEREST_RADIUS: z.coerce.number().min(20).max(300).default(160),
  RECONNECT_SECONDS: z.coerce.number().int().min(5).max(60).default(20),
  TRUST_PROXY: z.enum(['true', 'false']).default('false'),
});

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  const values = environment.parse(env);
  const origins = values.ALLOWED_ORIGINS.split(',').map((origin) => {
    const url = new URL(origin.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin.trim()) {
      throw new Error('ALLOWED_ORIGINS must contain exact HTTP(S) origins, without paths.');
    }
    return url.origin;
  });
  if (env.NODE_ENV === 'production' && origins.some((origin) => !origin.startsWith('https://'))) {
    throw new Error('Production browser origins must use HTTPS.');
  }
  return { ...values, origins };
}

export type Config = ReturnType<typeof readConfig>;
