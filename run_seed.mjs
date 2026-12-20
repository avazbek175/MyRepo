import dotenv from 'dotenv';
dotenv.config({ path: './.env' });

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const toDate = (value) => (value ? new Date(value) : null);

async function main() {
  // Check current state
  const settingsCount = await prisma.siteSetting.count({ where: { id: 'singleton' } });
  console.log('SiteSetting count before seed:', settingsCount);
  
  const translCount = await prisma.translation.count({});
  console.log('Translation count before seed:', translCount);
  
  // 1. Seed/update settings (upsert)
  await prisma.siteSetting.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      siteName: 'Avazbek.dev',
      siteTagline: 'Full-Stack Developer & Product Engineer',
      siteDescription: "Avazbek — full-stack dasturchi va mahsulot muhandisi. Veb-ilovalar, mobil dasturlar va ochiq kodli loyihalarni noldan yaratadi.",
      profileName: 'Avazbek',
      profileTitle: 'Full-Stack Developer & Product Engineer',
      email: 'hello@avazbek.dev',
      phone: '+998 90 000 00 00',
      location: 'Toshkent, O\'zbekiston',
      availabilityStatus: 'OPEN_TO_WORK',
      availabilityLabel: 'Yangi loyihalar uchun ochiq',
      accentColor: '#C6F24E',
      fontFamily: 'Manrope',
      defaultTheme: 'dark',
      defaultLocale: 'UZ',
      seoTitle: 'Avazbek — Full-Stack Developer & Product Engineer',
      seoDescription: "Avazbekning shaxsiy portfoliysi: veb-ilovalar, dasturiy mahsulotlar, ochiq kodli loyihalar va texnik maqolalar.",
      seoKeywords: 'full-stack developer, portfolio, react, node.js, typescript, uzbekistan, dasturchi',
      ogImageUrl: null,
      twitterHandle: '@avazbek',
      footerText: "G'oyalarni tez, ishonchli va chiroyli raqamli mahsulotlarga aylantiraman.",
      copyrightText: '© {year} Avazbek. Barcha huquqlar himoyalangan.',
    },
  });
  console.log('SiteSetting seeded/updated');
  
  // 2. Seed translations (uz, en, ru) - using Prisma Locale enum values
  await prisma.translation.createMany({
    data: [
      { locale: 'UZ', key: 'siteName', value: 'Avazbek.dev' },
      { locale: 'UZ', key: 'siteTagline', value: 'Full-Stack Developer & Product Engineer' },
      { locale: 'UZ', key: 'siteDescription', value: "Avazbek — full-stack dasturchi va mahsulot muhandisi. Veb-ilovalar, mobil dasturlar va ochiq kodli loyihalarni noldan yaratadi." },
      { locale: 'EN', key: 'siteName', value: 'Avazbek.dev' },
      { locale: 'EN', key: 'siteTagline', value: 'Full-Stack Developer & Product Engineer' },
      { locale: 'EN', key: 'siteDescription', value: "Avazbek — full-stack developer and product engineer. Web applications, mobile apps and open source projects built from scratch." },
      { locale: 'RU', key: 'siteName', value: 'Avazbek.dev' },
      { locale: 'RU', key: 'siteTagline', value: 'Full-Stack Developer & Product Engineer' },
      { locale: 'RU', key: 'siteDescription', value: "Avazbek — полный-stack разработчик и продукт-менеджер. Веб-приложения, мобильные приложения и открытые проекты, созданные с нуля." },
    ],
    skipDuplicates: true,
  });
  console.log('Translations seeded');
  
  // Verify
  const newTranslCount = await prisma.translation.count({});
  console.log('Translation count after seed:', newTranslCount);
  
  console.log('Seed complete!');
  
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});