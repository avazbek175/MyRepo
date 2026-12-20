/**
 * Secure admin account creation.
 *
 * Usage:
 *   npm run admin:create -- --email owner@example.com --password "..." --name "Owner" --role SUPER_ADMIN
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:create
 *
 * Never hardcode credentials — this script reads them from arguments or env.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { PrismaClient, type AdminRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const prisma = new PrismaClient();

function parseArgs(argv: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg?.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value && !value.startsWith('--')) {
        result[key] = value;
        i += 1;
      }
    }
  }
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const email = (args.email ?? process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const password = args.password ?? process.env.ADMIN_PASSWORD ?? '';
  const name = (args.name ?? process.env.ADMIN_NAME ?? 'Owner').trim();
  const roleInput = (args.role ?? 'SUPER_ADMIN').toUpperCase();
  const validRoles: AdminRole[] = ['SUPER_ADMIN', 'ADMIN', 'EDITOR'];

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Provide a valid --email (or ADMIN_EMAIL)');
  }
  if (password.length < 10) {
    throw new Error('Password must be at least 10 characters');
  }
  if (!validRoles.includes(roleInput as AdminRole)) {
    throw new Error(`Role must be one of: ${validRoles.join(', ')}`);
  }

  const existing = await prisma.admin.findUnique({ where: { email } });
  if (existing) {
    throw new Error(`An admin with ${email} already exists. Use the admin panel to change the password.`);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await prisma.admin.create({
    data: { email, passwordHash, name, role: roleInput as AdminRole },
  });

  await prisma.adminAuditLog.create({
    data: {
      adminId: admin.id,
      action: 'auth.setup',
      entityType: 'admin',
      entityId: admin.id,
      summary: `Admin account created via CLI (${admin.role})`,
    },
  });

  console.log(`✔ Admin created: ${admin.email} (${admin.role})`);
}

main()
  .catch((error: unknown) => {
    console.error('✖', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
