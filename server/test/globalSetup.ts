import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { repoRoot, TEST_PORT, testEnv } from './testEnv';

let pg: EmbeddedPostgres | undefined;

function runNode(args: string[], env: NodeJS.ProcessEnv): void {
  const result = spawnSync(process.execPath, args, { cwd: repoRoot, env, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(
      `Command failed (${result.status}): node ${args.join(' ')}\n--- stdout ---\n${result.stdout}\n--- stderr ---\n${result.stderr}`,
    );
  }
}

/**
 * Starts an isolated PostgreSQL cluster for the test run (port 55433, database
 * `portfolio_test`), resets its schema, applies migrations and seeds it.
 * The development database on port 55432 is never touched.
 */
export async function setup(): Promise<void> {
  Object.assign(process.env, testEnv);

  const dataDir = path.join(repoRoot, '.pgdata-test');
  const isFirstRun = !fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    port: TEST_PORT,
    user: 'postgres',
    password: 'postgres',
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => undefined,
    onError: () => undefined,
  });
  if (isFirstRun) await pg.initialise();
  await pg.start();

  const maintenance = pg.getPgClient('postgres');
  await maintenance.connect();
  const exists = await maintenance.query('SELECT 1 FROM pg_database WHERE datname = $1', ['portfolio_test']);
  if (exists.rowCount === 0) {
    await maintenance.query(`CREATE DATABASE "portfolio_test" ENCODING 'UTF8'`);
  }
  await maintenance.end();

  const client = pg.getPgClient('portfolio_test');
  await client.connect();
  const dbRow = await client.query('SELECT current_database() AS name');
  const dbName = String((dbRow.rows[0] as { name?: string } | undefined)?.name ?? '');
  if (!dbName.endsWith('_test')) {
    await client.end();
    throw new Error(`Refusing to reset non-test database "${dbName}"`);
  }
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await client.end();

  fs.rmSync(path.join(repoRoot, testEnv.LOCAL_UPLOAD_DIR ?? ''), { recursive: true, force: true });

  const env = { ...process.env, ...testEnv };
  runNode(
    [
      path.join(repoRoot, 'node_modules/prisma/build/index.js'),
      'migrate',
      'deploy',
      '--schema',
      path.join(repoRoot, 'database/prisma/schema.prisma'),
    ],
    env,
  );
  runNode(['--import', 'tsx', path.join(repoRoot, 'database/seeds/seed.ts')], env);
}

export async function teardown(): Promise<void> {
  if (pg) {
    await pg.stop().catch(() => undefined);
    pg = undefined;
  }
}
