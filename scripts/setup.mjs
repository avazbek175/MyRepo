#!/usr/bin/env node
/**
 * Creates a local .env from .env.example with freshly generated secrets.
 * Never overwrites an existing .env file. Never contains hardcoded secrets.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');

if (fs.existsSync(envPath)) {
  console.log('.env already exists — leaving it untouched.');
  process.exit(0);
}

const randomHex = (bytes) => crypto.randomBytes(bytes).toString('hex');
let content = fs.readFileSync(examplePath, 'utf8');
content = content.replace(/^JWT_ACCESS_SECRET=.*$/m, `JWT_ACCESS_SECRET=${randomHex(48)}`);
content = content.replace(/^SETUP_TOKEN=.*$/m, `SETUP_TOKEN=${crypto.randomBytes(24).toString('base64url')}`);
fs.writeFileSync(envPath, content, { mode: 0o600 });

const setupToken = content.match(/^SETUP_TOKEN=(.*)$/m)?.[1];
console.log('✔ Created .env with freshly generated secrets.');
console.log('\nNext steps:');
console.log('  1. npm run dev            (starts local PostgreSQL, API and web app)');
console.log('  2. Open http://localhost:5173/admin/login and use "First-time setup"');
console.log(`     Setup token: ${setupToken}`);
console.log('  (Save this token somewhere safe — it is stored only in your local .env)\n');
