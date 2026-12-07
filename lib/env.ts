import { z } from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'NEXT_PUBLIC_SUPABASE_ANON_KEY is required'),
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),
  SHARE_TOKEN_SECRET: z
    .string()
    .min(32, 'SHARE_TOKEN_SECRET must be at least 32 characters'),
  ROBLOX_OPEN_CLOUD_KEY: z.string().min(1).optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedPublicEnv: PublicEnv | null = null;
let cachedServerEnv: ServerEnv | null = null;

function emptyToUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) return cachedPublicEnv;
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: emptyToUndefined(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: emptyToUndefined(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  });
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid public environment configuration: ${details}`);
  }
  cachedPublicEnv = parsed.data;
  return cachedPublicEnv;
}

export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) return cachedServerEnv;
  const parsed = serverEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: emptyToUndefined(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: emptyToUndefined(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    SUPABASE_SERVICE_ROLE_KEY: emptyToUndefined(process.env.SUPABASE_SERVICE_ROLE_KEY),
    SHARE_TOKEN_SECRET: emptyToUndefined(process.env.SHARE_TOKEN_SECRET),
    ROBLOX_OPEN_CLOUD_KEY: emptyToUndefined(process.env.ROBLOX_OPEN_CLOUD_KEY),
    UPSTASH_REDIS_REST_URL: emptyToUndefined(process.env.UPSTASH_REDIS_REST_URL),
    UPSTASH_REDIS_REST_TOKEN: emptyToUndefined(process.env.UPSTASH_REDIS_REST_TOKEN),
  });
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid server environment configuration: ${details}`);
  }
  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

export function getShareTokenSecret(): string {
  const secret = emptyToUndefined(process.env.SHARE_TOKEN_SECRET);
  if (!secret || secret.length < 32) {
    throw new Error('SHARE_TOKEN_SECRET must be set and at least 32 characters long');
  }
  return secret;
}

export function getOptionalUpstashEnv(): { url: string; token: string } | null {
  const url = emptyToUndefined(process.env.UPSTASH_REDIS_REST_URL);
  const token = emptyToUndefined(process.env.UPSTASH_REDIS_REST_TOKEN);
  if (!url || !token) return null;
  try {
    new URL(url);
    return { url, token };
  } catch {
    return null;
  }
}

export function getOptionalRobloxOpenCloudKey(): string | null {
  return emptyToUndefined(process.env.ROBLOX_OPEN_CLOUD_KEY) ?? null;
}
