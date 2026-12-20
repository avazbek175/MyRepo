import { afterEach, describe, expect, it } from 'vitest';
import { createApp, resolveTrustProxy } from '../src/app.js';

const originalVercel = process.env.VERCEL;
const originalVercelEnv = process.env.VERCEL_ENV;

afterEach(() => {
  if (originalVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = originalVercel;
  if (originalVercelEnv === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = originalVercelEnv;
});

describe('trust proxy configuration', () => {
  it('trusts exactly one hop on Vercel even when TRUST_PROXY is not set', () => {
    expect(resolveTrustProxy(false, true)).toBe(1);
  });

  it('does not trust arbitrary proxies outside Vercel by default', () => {
    expect(resolveTrustProxy(false, false)).toBe(false);
  });

  it('trusts one hop when TRUST_PROXY is explicitly enabled', () => {
    expect(resolveTrustProxy(true, false)).toBe(1);
  });

  it('applies one trusted hop to the Express app on Vercel', () => {
    process.env.VERCEL = '1';
    expect(createApp().get('trust proxy')).toBe(1);
  });

  it('leaves trust proxy disabled locally', () => {
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    expect(createApp().get('trust proxy')).toBe(false);
  });
});
