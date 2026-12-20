import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Locates the monorepo root by walking up to the package.json that declares
 * npm workspaces. This works from server/src/config (dev), server/dist
 * (compiled bundle) and Vercel's function directory, unlike a fixed "../..".
 */
function findRepoRoot(...startsWith: string[]): string {
  for (const start of startsWith) {
    let dir = start;
    for (;;) {
      const pkgPath = path.join(dir, 'package.json');
      if (fs.existsSync(pkgPath)) {
        try {
          const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { workspaces?: unknown };
          if (pkg.workspaces) return dir;
        } catch {
          /* ignore malformed package.json and keep walking */
        }
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return startsWith[0];
}

const repoRoot = findRepoRoot(__dirname, process.cwd());

// Load root .env first, then an optional server/.env override. Existing
// process.env values (e.g. injected by the test runner) always win.
dotenv.config({ path: path.join(repoRoot, '.env') });
dotenv.config({ path: path.join(repoRoot, 'server', '.env'), override: true });

const optionalString = z.preprocess((v) => (v === '' || v === undefined ? undefined : v), z.string().optional());

const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    API_ORIGIN: optionalString,
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    TEST_DATABASE_URL: optionalString,
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(86_400).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    SETUP_TOKEN: optionalString,
    CORS_EXTRA_ORIGINS: optionalString,
    COOKIE_DOMAIN: optionalString,
    TRUST_PROXY: booleanish.default(false),
    STORAGE_DRIVER: z.enum(['r2', 'local', 'telegram']).optional(),
    R2_ACCOUNT_ID: optionalString,
    R2_ACCESS_KEY_ID: optionalString,
    R2_SECRET_ACCESS_KEY: optionalString,
    R2_BUCKET: optionalString,
    R2_ENDPOINT: optionalString,
    R2_PUBLIC_URL: optionalString,
    TELEGRAM_BOT_TOKEN: optionalString,
    TELEGRAM_MEDIA_CHAT_ID: optionalString,
    TELEGRAM_UPLOAD_MAX_SIZE: z.coerce.number().int().min(1).max(50).default(10),
    LOCAL_UPLOAD_DIR: z.string().default('server/storage/uploads'),
    MAX_UPLOAD_SIZE_MB: z.coerce.number().int().min(1).max(500).default(100),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  })
  .superRefine((value, ctx) => {
    if (value.STORAGE_DRIVER === 'r2') {
      for (const key of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'] as const) {
        if (!value[key]) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: `${key} is required when STORAGE_DRIVER=r2` });
        }
      }
    }
    if (value.TELEGRAM_BOT_TOKEN && !value.TELEGRAM_MEDIA_CHAT_ID) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['TELEGRAM_MEDIA_CHAT_ID'], message: 'TELEGRAM_MEDIA_CHAT_ID is required when TELEGRAM_BOT_TOKEN is set' });
    }
    if (value.TELEGRAM_BOT_TOKEN && value.STORAGE_DRIVER !== 'r2' && value.STORAGE_DRIVER !== undefined) {
      // Telegram mode is independent of storage driver
    }
    if (value.NODE_ENV === 'production' && value.JWT_ACCESS_SECRET.length < 48) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'Use a JWT_ACCESS_SECRET of at least 48 characters in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}\n\nRun "npm run setup" to generate a local .env file.`);
}

const data = parsed.data;

const r2Configured = Boolean(data.R2_ACCOUNT_ID && data.R2_ACCESS_KEY_ID && data.R2_SECRET_ACCESS_KEY && data.R2_BUCKET);
const storageDriver = data.STORAGE_DRIVER ?? (r2Configured ? 'r2' : 'local');
if (storageDriver === 'r2' && !r2Configured) {
  throw new Error('STORAGE_DRIVER=r2 requires R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET');
}
if (storageDriver === 'telegram' && (!data.TELEGRAM_BOT_TOKEN || !data.TELEGRAM_MEDIA_CHAT_ID)) {
  throw new Error('STORAGE_DRIVER=telegram requires TELEGRAM_BOT_TOKEN and TELEGRAM_MEDIA_CHAT_ID');
}

export const env = Object.freeze({
  ...data,
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  isDevelopment: data.NODE_ENV === 'development',
  storageDriver,
  localUploadDir: path.isAbsolute(data.LOCAL_UPLOAD_DIR)
    ? data.LOCAL_UPLOAD_DIR
    : path.resolve(repoRoot, data.LOCAL_UPLOAD_DIR),
  clientOrigins: [
    data.CLIENT_ORIGIN,
    ...(data.CORS_EXTRA_ORIGINS?.split(',').map((s) => s.trim()).filter(Boolean) ?? []),
  ],
  repoRoot,
});

export type Env = typeof env;
