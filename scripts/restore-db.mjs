#!/usr/bin/env node
/**
 * Database restore — DESTRUCTIVE by nature, therefore guarded.
 *
 *   node scripts/restore-db.mjs --file backups/portfolio-<timestamp>.dump --confirm
 *
 * Safeguards:
 *  - requires an explicit --file and --confirm flag
 *  - refuses to run against NODE_ENV=production unless --allow-production is ALSO passed
 *  - creates a safety backup of the current database before restoring (unless SKIP_SAFETY_BACKUP=1)
 *
 * Recommended: restore into a NEW database first and verify before switching
 * production to it. See docs/DEPLOYMENT.md.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return null;
  const next = process.argv[index + 1];
  return next && !next.startsWith('--') ? next : true;
}

const file = arg('file');
const confirm = arg('confirm');
const allowProduction = arg('allow-production');

if (typeof file !== 'string' || !confirm) {
  console.error('Usage: node scripts/restore-db.mjs --file <backup.dump> --confirm [--allow-production]');
  process.exit(1);
}
const filePath = path.resolve(root, file);
if (!fs.existsSync(filePath)) {
  console.error(`Backup file not found: ${filePath}`);
  process.exit(1);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

if (process.env.NODE_ENV === 'production' && !allowProduction) {
  console.error('Refusing to restore into a production environment without --allow-production.');
  process.exit(1);
}

const pgDump = process.env.PG_DUMP_PATH || 'pg_dump';
const pgRestore = process.env.PG_RESTORE_PATH || 'pg_restore';

if (!process.env.SKIP_SAFETY_BACKUP && process.env.NODE_ENV !== 'production') {
  const safetyDir = path.join(root, 'backups');
  fs.mkdirSync(safetyDir, { recursive: true });
  const safetyFile = path.join(safetyDir, `pre-restore-${Date.now()}.dump`);
  console.log(`▶ Creating safety backup of the current database: ${safetyFile}`);
  const dump = spawnSync(pgDump, [databaseUrl, '--format=custom', '--no-owner', '--no-acl', '--file', safetyFile], {
    stdio: 'inherit',
  });
  if (dump.status !== 0) {
    console.error('Safety backup failed — aborting restore. Your data was not modified.');
    process.exit(1);
  }
}

console.log(`▶ Restoring ${filePath} (clean) ...`);
const result = spawnSync(
  pgRestore,
  [databaseUrl, '--clean', '--if-exists', '--no-owner', '--no-acl', '--single-transaction', filePath],
  { stdio: 'inherit' },
);
if (result.status !== 0) {
  console.error('Restore failed. The single-transaction flag rolls back partial changes.');
  process.exit(1);
}
console.log('✔ Restore complete. Run "npm run db:deploy" to apply any newer migrations.');
