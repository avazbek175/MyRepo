import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
p.$connect().then(() => console.log('Connected')).catch(e => console.error('Error:', e.message)).finally(() => p.$disconnect());