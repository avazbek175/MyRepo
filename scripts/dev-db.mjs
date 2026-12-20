#!/usr/bin/env node
/**
 * Local development PostgreSQL using embedded-postgres (real PostgreSQL 18).
 * Data lives in <repo>/.pgdata and is never deleted automatically.
 *
 *   npm run dev:db        -> start local PostgreSQL on 127.0.0.1:55432
 *
 * On the very first start the script creates the `portfolio` and `portfolio_test`
 * databases, applies migrations and runs the (idempotent) seed.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, '.pgdata');
const port = Number(process.env.DEV_DB_PORT || 55432);
const user = process.env.DEV_DB_USER || 'postgres';
const password = process.env.DEV_DB_PASSWORD || 'postgres';
const logFile = path.join(root, '.pgdata.log');

function run(command) {
  const result = spawnSync(command, { cwd: root, stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    throw new Error(`Command failed: ${command}`);
  }
}

async function main() {
  const isFirstRun = !fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    port,
    user,
    password,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: (message) => fs.appendFileSync(logFile, `${message}\n`),
    onError: (message) => fs.appendFileSync(logFile, `${String(message)}\n`),
  });

  if (isFirstRun) {
    console.log('▶ Initialising local PostgreSQL cluster in .pgdata ...');
    await pg.initialise();
  }

  console.log(`▶ Starting PostgreSQL on 127.0.0.1:${port} ...`);
  await pg.start();

  const ensureDb = async (name) => {
    try {
      const client = pg.getPgClient('postgres');
      await client.connect();
      const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
      if (exists.rowCount === 0) {
        await client.query(`CREATE DATABASE "${name}" ENCODING 'UTF8'`);
        console.log(`✔ Created database "${name}"`);
      }
      await client.end();
    } catch (error) {
      console.warn(`Could not verify database "${name}":`, error instanceof Error ? error.message : error);
    }
  };

  await ensureDb('portfolio');
  await ensureDb('portfolio_test');

  if (isFirstRun || process.env.DEV_DB_AUTO_MIGRATE === 'true') {
    console.log('▶ Applying migrations and seeding (idempotent) ...');
    try {
      run('npm.cmd run db:deploy');
      run('npm.cmd run db:seed');
    } catch (error) {
      console.warn('⚠ Automatic migrate/seed failed. Run "npm run db:deploy" and "npm run db:seed" manually.');
      console.warn(error instanceof Error ? error.message : error);
    }
  }

  console.log('\n✔ Local PostgreSQL is ready. Press Ctrl+C to stop.\n');

  const shutdown = async () => {
    try {
      await pg.stop();
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Keep the process alive while PostgreSQL runs.
  await new Promise(() => {});
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
