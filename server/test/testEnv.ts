import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const TEST_PORT = 55433;
export const TEST_DB_URL = `postgresql://postgres:postgres@127.0.0.1:${TEST_PORT}/portfolio_test?schema=public`;
export const TEST_JWT_SECRET = 'test-jwt-access-secret-0123456789-abcdefghijklmnopqrstuvwxyz';
export const TEST_SETUP_TOKEN = 'test-setup-token-0123456789';
export const TEST_UPLOAD_DIR = 'server/.tmp/test-uploads';

/** Environment injected into Vitest workers and the global setup process. */
export const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '4100',
  DATABASE_URL: TEST_DB_URL,
  JWT_ACCESS_SECRET: TEST_JWT_SECRET,
  ACCESS_TOKEN_TTL_SECONDS: '900',
  REFRESH_TOKEN_TTL_DAYS: '7',
  SETUP_TOKEN: TEST_SETUP_TOKEN,
  CLIENT_ORIGIN: 'http://localhost:5173',
  CORS_EXTRA_ORIGINS: '',
  COOKIE_DOMAIN: '',
  TRUST_PROXY: 'false',
  STORAGE_DRIVER: 'local',
  R2_ACCOUNT_ID: '',
  R2_ACCESS_KEY_ID: '',
  R2_SECRET_ACCESS_KEY: '',
  R2_BUCKET: '',
  R2_ENDPOINT: '',
  R2_PUBLIC_URL: '',
  LOCAL_UPLOAD_DIR: TEST_UPLOAD_DIR,
  MAX_UPLOAD_SIZE_MB: '10',
  LOG_LEVEL: 'silent',
};
