#!/usr/bin/env node
/**
 * Safe database backup (pg_dump custom format). Read-only against the database.
 *
 *   npm run db:backup                 -> backups/portfolio-<timestamp>.dump
 *   npm run db:backup -- ./my-folder  -> custom output folder
 *
 * Requires `pg_dump` on PATH (or PG_DUMP_PATH) and DATABASE_URL in .env.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is not set. Add it to .env first.');
  process.exit(1);
}

const pgDump = process.env.PG_DUMP_PATH || 'pg_dump';
const version = spawnSync(pgDump, ['--version'], { encoding: 'utf8' });
if (version.status !== 0) {
  console.error(`pg_dump was not found (${pgDump}). Install PostgreSQL client tools or set PG_DUMP_PATH.`);
  process.exit(1);
}

const outDir = path.resolve(root, process.argv[2] || 'backups');
fs.mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outFile = path.join(outDir, `portfolio-${stamp}.dump`);

console.log(`▶ Backing up database to ${outFile} ...`);
const result = spawnSync(pgDump, [databaseUrl, '--format=custom', '--no-owner', '--no-acl', '--file', outFile], {
  stdio: 'inherit',
});

if (result.status !== 0) {
  console.error('Backup failed. Existing data was not modified.');
  process.exit(1);
}

const size = fs.statSync(outFile).size;
console.log(`✔ Backup complete (${(size / 1024).toFixed(1)} KB): ${outFile}`);
console.log('  Verify it with: pg_restore --list "' + outFile + '"');
