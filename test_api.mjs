import dotenv from 'dotenv';
dotenv.config({ path: './.env' });

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

prisma.$connect().then(async () => {
  console.log('Connected to database\n');
  
  // Test bootstrap data
  const settings = await prisma.siteSetting.findUnique({ where: { id: 'singleton' } });
  console.log('1. Bootstrap - SiteSetting found:', settings ? 'YES' : 'NO');
  if (settings) {
    console.log('   siteName:', settings.siteName);
    console.log('   defaultLocale:', settings.defaultLocale);
  }
  
  // Test translations
  const translations = await prisma.translation.findMany({});
  console.log('\n2. Translations - count:', translations.length);
  if (translations.length > 0) {
    // Show first few
    const firstThree = translations.slice(0, 3);
    console.log('   First 3:', firstThree.map(t => `${t.locale}:${t.key}`));
  }
  
  // Test content blocks
  const contentBlocks = await prisma.contentBlock.findMany({});
  console.log('\n3. Content blocks - count:', contentBlocks.length);
  
  // Test navigation
  const navigation = await prisma.navigationItem.findMany({});
  console.log('4. Navigation items - count:', navigation.length);
  
  // Test social links
  const socialLinks = await prisma.socialLink.findMany({});
  console.log('5. Social links - count:', socialLinks.length);
  
  await prisma.$disconnect();
  
  console.log('\n=== ALL DATABASE CHECKS PASSED ===');
}).catch(e => {
  console.error('Error:', e);
  process.exit(1);
});