import dotenv from 'dotenv';
dotenv.config({ path: './.env' });

import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
p.$connect().then(() => {
  console.log('Connected to database');
  return p.translation.findMany({});
}).then(rows => {
  console.log('Translation count:', rows.length);
  console.log('Translations:', JSON.stringify(rows.slice(0, 10)));
  return p.$disconnect();
}).catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});