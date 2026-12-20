import path from 'node:path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve('./.env') });

// Import prisma client directly
const { PrismaClient } = await import('@prisma/client');
const prisma = new PrismaClient();

import { defaultSettings } from '@portfolio/shared/src/data/defaultSettings.js';

// But this won't work easily because of module resolution

// Let me just use a simpler approach - run via npx tsx
console.log('PrismaClient imported successfully');
console.log('Database URL:', process.env.DATABASE_URL);

await prisma.$connect();
console.log('Connected to database');

const row = await prisma.siteSetting.findUnique({ where: { id: 'singleton' } });
console.log('SiteSetting:', row);

await prisma.$disconnect();