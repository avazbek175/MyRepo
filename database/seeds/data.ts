/**
 * Default CMS content used by the seed script. Everything here is editable in
 * the admin panel after seeding. Keep translations complete for uz / en / ru.
 */

const l = (uz: string, en: string, ru: string) => ({ uz, en, ru });

export const defaultSettings = {
  id: 'singleton',
  siteName: 'Avazbek.dev',
  siteTagline: 'Full-Stack Developer & Product Engineer',
  siteDescription:
    "Avazbek — full-stack dasturchi va mahsulot muhandisi. Veb-ilovalar, mobil dasturlar va ochiq kodli loyihalarni noldan yaratadi.",
  profileName: 'Avazbek',
  profileTitle: 'Full-Stack Developer & Product Engineer',
  email: 'hello@avazbek.dev',
  phone: '+998 90 000 00 00',
  location: 'Toshkent, O‘zbekiston',
  availabilityStatus: 'OPEN_TO_WORK' as const,
  availabilityLabel: 'Yangi loyihalar uchun ochiq',
  accentColor: '#C6F24E',
  fontFamily: 'Manrope',
  defaultTheme: 'dark',
  defaultLocale: 'UZ' as const,
  seoTitle: 'Avazbek — Full-Stack Developer & Product Engineer',
  seoDescription:
    "Avazbekning shaxsiy portfoliysi: veb-ilovalar, dasturiy mahsulotlar, ochiq kodli loyihalar va texnik maqolalar.",
  seoKeywords: 'full-stack developer, portfolio, react, node.js, typescript, uzbekistan, dasturchi',
  twitterHandle: '@avazbek',
  footerText: "G‘oyalarni tez, ishonchli va chiroyli raqamli mahsulotlarga aylantiraman.",
  copyrightText: '© {year} Avazbek. Barcha huquqlar himoyalangan.',
};

export const defaultContent: Record<string, Record<string, unknown>> = {
  hero: {
    eyebrow: l('Full-Stack Developer · Toshkent', 'Full-Stack Developer · Tashkent', 'Full-Stack разработчик · Ташкент'),
    title: l('G‘oyalarni raqamli', 'Turning ideas into', 'Превращаю идеи в'),
    titleAccent: l('mahsulotga aylantiraman', 'digital products', 'цифровые продукты'),
    subtitle: l(
      'Men Avazbek — mahsulotning g‘oyasidan tortib ishga tushishigacha bo‘lgan butun yo‘lni o‘zim bosib o‘taman.',
      "I'm Avazbek — I own the entire journey of a product, from the first idea to a reliable launch.",
      'Я Авазбек — провожу продукт через весь путь: от идеи до надёжного запуска.',
    ),
    description: l(
      "Veb va mobil ilovalarni loyihalash, ishlab chiqish va masshtablash bilan shug‘ullanaman. Toza kod, o‘ylangan interfeys va barqaror arxitektura — har bir loyihamning asosi.",
      'I design, build and scale web and mobile applications. Clean code, thoughtful interfaces and resilient architecture are the foundation of every project I ship.',
      'Проектирую, разрабатываю и масштабирую веб- и мобильные приложения. Чистый код, продуманный интерфейс и надёжная архитектура — основа каждого проекта.',
    ),
    primaryCta: l('Ishlarimni ko‘rish', 'Explore my work', 'Смотреть работы'),
    secondaryCta: l('Bog‘lanish', 'Get in touch', 'Связаться'),
    scrollHint: l('Pastga suring', 'Scroll to explore', 'Прокрутите вниз'),
    stats: [
      {
        value: '5+',
        label: l('yillik tajriba', 'years of experience', 'лет опыта'),
      },
      {
        value: '20+',
        label: l('yetkazilgan loyiha', 'projects delivered', 'реализованных проектов'),
      },
      {
        value: '8+',
        label: l('dasturiy mahsulot', 'software products', 'программных продуктов'),
      },
      {
        value: '99%',
        label: l('mijozlar mamnuniyati', 'client satisfaction', 'довольных клиентов'),
      },
    ],
  },
  about: {
    heading: l('Kod ortidagi odam', 'The person behind the code', 'Человек за кодом'),
    intro: l(
      'Mahsulot menejeri bilan bir tilda gaplashadigan, dizayn detallarini sezadigan va kod sifatiga mas’uliyat bilan yondashadigan dasturchi.',
      'A developer who speaks the same language as product managers, notices design details and takes responsibility for code quality.',
      'Разработчик, который говорит на одном языке с продакт-менеджерами, замечает детали дизайна и отвечает за качество кода.',
    ),
    bio: l(
      "Men 2020-yildan buyon veb va mobil ilovalar ustida ishlayman. Kichik startaplar uchun MVP'lardan tortib yirik biznes jarayonlarini avtomatlashtiruvchi platformalargacha — turli ko‘lamdagi mahsulotlarni ishga tushirganman.\n\nIshimda eng muhim narsa — foydalanuvchi muammosini chuqur tushunish. Shundan keyin arxitektura, interfeys va kod o‘z-o‘zidan aniq bo‘lib qoladi. Men React, TypeScript, Node.js va PostgreSQL atrofidagi to‘liq stekda ishlayman, lekin har doim yangi texnologiyalarni o‘rganishga ochiqman.",
      "I have been building web and mobile applications since 2020. From MVPs for early-stage startups to platforms that automate core business operations, I have shipped products of different scales.\n\nWhat matters most in my work is a deep understanding of the user's problem. Once that is clear, architecture, interface and code follow naturally. I work across a full stack around React, TypeScript, Node.js and PostgreSQL, and I am always open to learning new technologies.",
      'С 2020 года разрабатываю веб- и мобильные приложения. От MVP для стартапов до платформ, автоматизирующих ключевые бизнес-процессы, — я запускал продукты разного масштаба.\n\nГлавное в моей работе — глубокое понимание задачи пользователя. Когда оно есть, архитектура, интерфейс и код складываются естественно. Работаю в полном стеке React, TypeScript, Node.js и PostgreSQL и всегда открыт к новым технологиям.',
    ),
    philosophyTitle: l('Ish falsafam', 'How I work', 'Мой подход к работе'),
    philosophy: l(
      "Har bir qaror foydalanuvchi uchun qanday qiymat yaratishini so‘rayman. Murakkablikni yashirmayman, balki uni soddalashtiraman. Kodni kelajakdagi jamoa o‘qiy oladigan qilib yozaman va hech qachon ishlamaydigan tugmalarni qoldirmayman.",
      'I ask what value every decision creates for the user. I do not hide complexity — I reduce it. I write code that future teammates can read, and I never ship buttons that do nothing.',
      'Спрашиваю, какую ценность каждое решение создаёт для пользователя. Не прячу сложность, а упрощаю её. Пишу код, понятный будущей команде, и никогда не выпускаю кнопки, которые ничего не делают.',
    ),
    quote: l(
      'Yaxshi mahsulot — bu ko‘rinmaydigan murakkablik ortidagi ko‘rinadigan soddalik.',
      'A great product is visible simplicity built on invisible complexity.',
      'Отличный продукт — это видимая простота, стоящая на невидимой сложности.',
    ),
    quoteAuthor: l('Avazbek', 'Avazbek', 'Авазбек'),
    resumeLabel: l('Rezyumeni yuklab olish', 'Download résumé', 'Скачать резюме'),
    highlights: [
      {
        title: l('Mahsulotga yo‘naltirilganlik', 'Product mindset', 'Продуктовое мышление'),
        description: l(
          'Faqat kod emas, balki foydalanuvchi tajribasi va biznes maqsadlari haqida ham o‘ylayman.',
          'I think beyond code — about user experience and business goals.',
          'Думаю не только о коде, но и о пользовательском опыте и целях бизнеса.',
        ),
      },
      {
        title: l('Toza va barqaror kod', 'Clean, maintainable code', 'Чистый и надёжный код'),
        description: l(
          'TypeScript, testlar va aniq arxitektura — o‘zgarishlardan qo‘rqmaydigan loyiha uchun.',
          'TypeScript, tests and clear architecture for a codebase that welcomes change.',
          'TypeScript, тесты и понятная архитектура — для проекта, не боящегося изменений.',
        ),
      },
      {
        title: l('Tez yetkazib berish', 'Fast delivery', 'Быстрая поставка'),
        description: l(
          'Kichik, tushunarli iteratsiyalar orqali g‘oyani tezda ishlaydigan mahsulotga aylantiraman.',
          'Small, understandable iterations turn an idea into a working product quickly.',
          'Небольшими понятными итерациями быстро превращаю идею в работающий продукт.',
        ),
      },
      {
        title: l('Xavfsizlik birinchi o‘rinda', 'Security first', 'Безопасность прежде всего'),
        description: l(
          'Autentifikatsiya, validatsiya va ma’lumotlar himoyasi har bir loyihada standart hisoblanadi.',
          'Authentication, validation and data protection are standard in every project I build.',
          'Аутентификация, валидация и защита данных — стандарт в каждом моём проекте.',
        ),
      },
    ],
  },
  home: {
    projectsEyebrow: l('Tanlangan ishlar', 'Selected work', 'Избранные работы'),
    projectsTitle: l('Oxirgi loyihalar', 'Recent projects', 'Последние проекты'),
    projectsDescription: l(
      'Amalda ishlatilayotgan mahsulotlar: g‘oyadan boshlab ishga tushirish va rivojlantirishgacha.',
      'Products in active use — from the first idea to launch and continuous improvement.',
      'Продукты в активном использовании — от идеи до запуска и развития.',
    ),
    appsEyebrow: l('Dasturiy ta’minot', 'Software', 'Программное обеспечение'),
    appsTitle: l('Ilovalar katalogi', 'Application catalog', 'Каталог приложений'),
    appsDescription: l(
      'Turli platformalar uchun yaratilgan dasturlar. Har bir ilova uchun versiyalar, yangilanishlar va yuklab olish manbalari mavjud.',
      'Applications built for multiple platforms, with versions, changelogs and download sources.',
      'Приложения для разных платформ: версии, история изменений и источники загрузки.',
    ),
    skillsEyebrow: l('Vositalar', 'Toolbox', 'Инструменты'),
    skillsTitle: l('Texnologiyalar', 'Skills & technologies', 'Навыки и технологии'),
    skillsDescription: l(
      'Har kuni ishlatadigan texnologiyalar to‘plami.',
      'The set of technologies I use every day.',
      'Набор технологий, которые я использую каждый день.',
    ),
    experienceEyebrow: l('Yo‘lim', 'Journey', 'Путь'),
    experienceTitle: l('Tajriba', 'Experience', 'Опыт'),
    experienceDescription: l(
      'Turli jamoalarda mahsulot yaratish va o‘sish tarixi.',
      'A track record of building products with different teams.',
      'История создания продуктов в разных командах.',
    ),
    blogEyebrow: l('Yozmalar', 'Writing', 'Статьи'),
    blogTitle: l('So‘nggi maqolalar', 'Latest articles', 'Последние статьи'),
    blogDescription: l(
      'Dasturlash, arxitektura va ish jarayoni haqidagi fikrlar.',
      'Thoughts on programming, architecture and the craft of building software.',
      'Размышления о программировании, архитектуре и ремесле разработки.',
    ),
    ctaTitle: l('Birgalikda ajoyib narsa yaratamizmi?', 'Have an idea worth building?', 'Есть идея, которую стоит реализовать?'),
    ctaDescription: l(
      'Loyihangiz haqida gapirib bering — bir necha kun ichida aniq taklif va reja bilan qaytaman.',
      'Tell me about your project — I will get back with a clear proposal and plan within a few days.',
      'Расскажите о проекте — вернусь с конкретным предложением и планом в течение нескольких дней.',
    ),
    ctaButton: l('Loyihani muhokama qilish', 'Start a conversation', 'Обсудить проект'),
  },
  contact: {
    heading: l('Keling, gaplashamiz', 'Let’s talk', 'Давайте поговорим'),
    description: l(
      'Yangi loyiha, hamkorlik yoki shunchaki savol bo‘lsa ham yozing. Har bir xabarni shaxsan o‘qib javob beraman.',
      'Whether you have a new project, a partnership idea or just a question — write to me. I personally read and answer every message.',
      'Новый проект, сотрудничество или просто вопрос — напишите мне. Я лично читаю и отвечаю на каждое сообщение.',
    ),
    responseNote: l(
      'Odatda 24 soat ichida javob beraman.',
      'I usually reply within 24 hours.',
      'Обычно отвечаю в течение 24 часов.',
    ),
    formTitle: l('Xabar yuborish', 'Send a message', 'Отправить сообщение'),
    nameLabel: l('Ismingiz', 'Your name', 'Ваше имя'),
    emailLabel: l('Email manzilingiz', 'Email address', 'Email'),
    subjectLabel: l('Mavzu', 'Subject', 'Тема'),
    messageLabel: l('Xabar', 'Message', 'Сообщение'),
    submitLabel: l('Xabarni yuborish', 'Send message', 'Отправить'),
    successMessage: l(
      'Xabaringiz uchun rahmat! Tez orada javob beraman.',
      'Thank you for your message! I will get back to you soon.',
      'Спасибо за сообщение! Скоро отвечу.',
    ),
    errorMessage: l(
      'Xabarni yuborishda xatolik yuz berdi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.',
      'Something went wrong while sending your message. Please try again shortly.',
      'Не удалось отправить сообщение. Попробуйте ещё раз чуть позже.',
    ),
  },
  privacy: {
    title: l('Maxfiylik siyosati', 'Privacy Policy', 'Политика конфиденциальности'),
    updated: l('Oxirgi yangilanish: 2026-yil yanvar', 'Last updated: January 2026', 'Последнее обновление: январь 2026'),
    intro: l(
      'Ushbu siyosat saytga tashrif buyurganingizda qanday ma’lumotlar yig‘ilishini va ulardan qanday foydalanilishini tushuntiradi.',
      'This policy explains what information is collected when you visit this site and how it is used.',
      'Эта политика объясняет, какие данные собираются при посещении сайта и как они используются.',
    ),
    body: l(
      `## Qanday ma’lumotlar yig‘iladi

- **Aloqa formasi.** Ismingiz, email manzilingiz, mavzu va xabar matni xabaringizga javob berish uchun saqlanadi.
- **Tashrif statistikasi.** Sahifa ko‘rishlari anonim tarzda qayd etiladi: sahifa yo‘li, qurilma turi, brauzer, operatsion tizim va tashrif manbai domeni. To‘liq IP manzillar saqlanmaydi — ular faqat qisqartirilgan xesh ko‘rinishida yoziladi.
- **Yuklab olishlar.** Ilovalarni yuklab olish so‘rovlari statistik maqsadlarda (qaysi ilova va manba orqali) qayd etiladi.

## Cookie fayllar

Sayt faqat zarur cookie fayllardan foydalanadi: tashrifchining tasodifiy identifikatori (takroriy tashriflarni ajratish uchun) va administrator sessiyasi uchun xavfsiz cookie. Reklama yoki uchinchi tomon kuzatuv cookie fayllari ishlatilmaydi.

## Uchinchi tomon havolalari

Yuklab olish havolalari Cloudflare R2, Google Drive, GitHub Releases yoki Dropbox kabi tashqi xizmatlarga olib borishi mumkin. Bunday xizmatlarga o‘tganingizda ularning shaxsiy ma’lumotlar siyosati amal qiladi.

## Ma’lumotlaringizni boshqarish

Saqlangan xabarlaringizni o‘chirishni yoki ma’lumotlaringiz haqida ma’lumot olishni istasangiz, saytdagi email manzil orqali bog‘laning.`,
      `## What data is collected

- **Contact form.** Your name, email address, subject and message are stored so I can reply to you.
- **Visit statistics.** Page views are recorded anonymously: page path, device type, browser, operating system and referring domain. Full IP addresses are never stored — only truncated hashes.
- **Downloads.** Download requests are recorded for statistics (which application and which mirror).

## Cookies

This site only uses essential cookies: a random visitor identifier (to distinguish repeat visits) and a secure cookie for the admin session. No advertising or third-party tracking cookies are used.

## Third-party links

Download links may lead to external services such as Cloudflare R2, Google Drive, GitHub Releases or Dropbox. Their own privacy policies apply once you leave this site.

## Controlling your data

If you want stored messages removed or want to know what data is held about you, get in touch through the email address on this site.`,
      `## Какие данные собираются

- **Форма обратной связи.** Ваше имя, email, тема и текст сообщения сохраняются, чтобы я мог ответить вам.
- **Статистика посещений.** Просмотры страниц фиксируются анонимно: путь страницы, тип устройства, браузер, операционная система и домен источника перехода. Полные IP-адреса не сохраняются — только сокращённые хеши.
- **Загрузки.** Запросы на скачивание приложений фиксируются для статистики (какое приложение и какой источник).

## Cookie-файлы

Сайт использует только необходимые cookie: случайный идентификатор посетителя (чтобы различать повторные визиты) и защищённую cookie административной сессии. Рекламные и сторонние трекинговые cookie не используются.

## Сторонние ссылки

Ссылки на скачивание могут вести на внешние сервисы: Cloudflare R2, Google Drive, GitHub Releases или Dropbox. После перехода на них действует их собственная политика конфиденциальности.

## Управление данными

Если вы хотите удалить сохранённые сообщения или узнать, какие данные о вас хранятся, свяжитесь со мной по email, указанному на сайте.`,
    ),
  },
  terms: {
    title: l('Foydalanish shartlari', 'Terms of Use', 'Условия использования'),
    updated: l('Oxirgi yangilanish: 2026-yil yanvar', 'Last updated: January 2026', 'Последнее обновление: январь 2026'),
    intro: l(
      'Ushbu saytdan foydalanish orqali quyidagi shartlarga rozilik bildirasiz.',
      'By using this site you agree to the following terms.',
      'Используя этот сайт, вы соглашаетесь со следующими условиями.',
    ),
    body: l(
      `## Sayt mazmuni

Portfolio, maqolalar va dasturiy ilovalar haqidagi ma’lumotlar umumiy tanishtirish maqsadida taqdim etiladi. Texnik spetsifikatsiyalar va versiyalar oldindan ogohlantirmasdan o‘zgarishi mumkin.

## Dasturiy ilovalar

Katalogdagi ilovalar o‘z litsenziya va foydalanish shartlariga ega bo‘lishi mumkin. Har bir ilovani yuklab olishdan oldin uning tavsifi va versiya eslatmalarini o‘qib chiqing. Ilovalar «mavjud holatida» taqdim etiladi.

## Ruxsat etilgan foydalanish

Sayt va undagi materiallardan noqonuniy maqsadlarda, boshqalarning huquqlarini buzuvchi tarzda yoki sayt ishiga zarar yetkazuvchi harakatlar uchun foydalanish taqiqlanadi.

## Havolalar

Saytda keltirilgan tashqi havolalar uchinchi tomon resurslariga olib boradi. Ularning mazmuni uchun javobgarlik egallari o‘z zimmasida.

## O‘zgartirishlar

Ushbu shartlar vaqti-vaqti bilan yangilanishi mumkin. Yangilangan matn shu sahifada e’lon qilingan paytdan kuchga kiradi.`,
      `## Site content

Information about projects, articles and software applications is provided for general presentation purposes. Technical specifications and versions may change without notice.

## Software applications

Applications in the catalog may be governed by their own licences and terms. Read each application's description and release notes before downloading. Applications are provided "as is".

## Acceptable use

You may not use this site or its materials for unlawful purposes, to infringe the rights of others, or in any way that harms the operation of the site.

## Links

External links on this site lead to third-party resources. Their owners are responsible for their content.

## Changes

These terms may be updated from time to time. Updated text takes effect from the moment it is published on this page.`,
      `## Содержимое сайта

Информация о проектах, статьях и программных приложениях предоставляется в ознакомительных целях. Технические характеристики и версии могут меняться без предварительного уведомления.

## Программные приложения

Приложения в каталоге могут распространяться на условиях собственных лицензий. Перед загрузкой ознакомьтесь с описанием приложения и списком изменений версии. Приложения предоставляются «как есть».

## Допустимое использование

Запрещается использовать сайт и его материалы в незаконных целях, для нарушения прав других лиц или действий, наносящих вред работе сайта.

## Ссылки

Внешние ссылки на сайте ведут на сторонние ресурсы. Ответственность за их содержимое несут их владельцы.

## Изменения

Эти условия могут периодически обновляться. Обновлённый текст вступает в силу с момента публикации на этой странице.`,
    ),
  },
  seoDefaults: {
    titleSuffix: l('Avazbek', 'Avazbek', 'Авазбек'),
    homeDescription: l(
      'Full-stack dasturchi Avazbekning portfoliysi: loyihalar, dasturiy ilovalar va texnik maqolalar.',
      'Portfolio of Avazbek, full-stack developer: projects, software applications and technical articles.',
      'Портфолио Авазбека, full-stack разработчика: проекты, приложения и технические статьи.',
    ),
  },
};

export const defaultNavigation = [
  { label: 'Bosh sahifa', labelEn: 'Home', labelRu: 'Главная', url: '/', location: 'HEADER' as const, sortOrder: 1 },
  { label: 'Men haqimda', labelEn: 'About', labelRu: 'Обо мне', url: '/about', location: 'HEADER' as const, sortOrder: 2 },
  { label: 'Loyihalar', labelEn: 'Projects', labelRu: 'Проекты', url: '/projects', location: 'HEADER' as const, sortOrder: 3 },
  { label: 'Ilovalar', labelEn: 'Applications', labelRu: 'Приложения', url: '/applications', location: 'HEADER' as const, sortOrder: 4 },
  { label: 'Blog', labelEn: 'Blog', labelRu: 'Блог', url: '/blog', location: 'HEADER' as const, sortOrder: 5 },
  { label: 'Bog‘lanish', labelEn: 'Contact', labelRu: 'Контакты', url: '/contact', location: 'HEADER' as const, sortOrder: 6 },
  { label: 'Loyihalar', labelEn: 'Projects', labelRu: 'Проекты', url: '/projects', location: 'FOOTER' as const, sortOrder: 1 },
  { label: 'Ilovalar', labelEn: 'Applications', labelRu: 'Приложения', url: '/applications', location: 'FOOTER' as const, sortOrder: 2 },
  { label: 'Blog', labelEn: 'Blog', labelRu: 'Блог', url: '/blog', location: 'FOOTER' as const, sortOrder: 3 },
  { label: 'Maxfiylik siyosati', labelEn: 'Privacy Policy', labelRu: 'Политика конфиденциальности', url: '/privacy', location: 'FOOTER' as const, sortOrder: 4 },
  { label: 'Foydalanish shartlari', labelEn: 'Terms of Use', labelRu: 'Условия использования', url: '/terms', location: 'FOOTER' as const, sortOrder: 5 },
];

export const defaultSocialLinks = [
  { label: 'GitHub', url: 'https://github.com/avazbek', icon: 'github', sortOrder: 1 },
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/avazbek', icon: 'linkedin', sortOrder: 2 },
  { label: 'Telegram', url: 'https://t.me/avazbek', icon: 'telegram', sortOrder: 3 },
  { label: 'X (Twitter)', url: 'https://x.com/avazbek', icon: 'twitter', sortOrder: 4 },
];

export const defaultCategories = [
  { kind: 'PROJECT' as const, slug: 'web-apps', name: 'Veb-ilovalar', nameEn: 'Web Applications', nameRu: 'Веб-приложения', sortOrder: 1 },
  { kind: 'PROJECT' as const, slug: 'developer-tools', name: 'Dasturchi vositalari', nameEn: 'Developer Tools', nameRu: 'Инструменты разработчика', sortOrder: 2 },
  { kind: 'PROJECT' as const, slug: 'mobile-apps', name: 'Mobil ilovalar', nameEn: 'Mobile Applications', nameRu: 'Мобильные приложения', sortOrder: 3 },
  { kind: 'PROJECT' as const, slug: 'open-source', name: 'Ochiq kod', nameEn: 'Open Source', nameRu: 'Открытый код', sortOrder: 4 },
  { kind: 'APPLICATION' as const, slug: 'productivity', name: 'Samaradorlik', nameEn: 'Productivity', nameRu: 'Продуктивность', sortOrder: 1 },
  { kind: 'APPLICATION' as const, slug: 'developer-tools', name: 'Dasturchi vositalari', nameEn: 'Developer Tools', nameRu: 'Инструменты разработчика', sortOrder: 2 },
  { kind: 'APPLICATION' as const, slug: 'utilities', name: 'Yordamchi dasturlar', nameEn: 'Utilities', nameRu: 'Утилиты', sortOrder: 3 },
  { kind: 'APPLICATION' as const, slug: 'mobile', name: 'Mobil ilovalar', nameEn: 'Mobile Apps', nameRu: 'Мобильные приложения', sortOrder: 4 },
  { kind: 'BLOG' as const, slug: 'engineering', name: 'Muhandislik', nameEn: 'Engineering', nameRu: 'Инженерия', sortOrder: 1 },
  { kind: 'BLOG' as const, slug: 'databases', name: 'Ma’lumotlar bazasi', nameEn: 'Databases', nameRu: 'Базы данных', sortOrder: 2 },
  { kind: 'BLOG' as const, slug: 'cloud', name: 'Bulut texnologiyalari', nameEn: 'Cloud', nameRu: 'Облачные технологии', sortOrder: 3 },
];

export const defaultSkills = [
  { name: 'TypeScript', category: 'Frontend', level: 95, sortOrder: 1 },
  { name: 'React', category: 'Frontend', level: 95, sortOrder: 2 },
  { name: 'Tailwind CSS', category: 'Frontend', level: 90, sortOrder: 3 },
  { name: 'Next.js', category: 'Frontend', level: 85, sortOrder: 4 },
  { name: 'Framer Motion', category: 'Frontend', level: 82, sortOrder: 5 },
  { name: 'Node.js', category: 'Backend', level: 92, sortOrder: 6 },
  { name: 'Express', category: 'Backend', level: 90, sortOrder: 7 },
  { name: 'PostgreSQL', category: 'Backend', level: 88, sortOrder: 8 },
  { name: 'Prisma ORM', category: 'Backend', level: 88, sortOrder: 9 },
  { name: 'REST API design', category: 'Backend', level: 90, sortOrder: 10 },
  { name: 'Docker', category: 'DevOps', level: 82, sortOrder: 11 },
  { name: 'Cloudflare R2 / S3', category: 'DevOps', level: 80, sortOrder: 12 },
  { name: 'Linux', category: 'DevOps', level: 80, sortOrder: 13 },
  { name: 'Git & GitHub Actions', category: 'DevOps', level: 88, sortOrder: 14 },
  { name: 'React Native', category: 'Mobile', level: 78, sortOrder: 15 },
  { name: 'Vitest & Playwright', category: 'Quality', level: 86, sortOrder: 16 },
  { name: 'Figma', category: 'Design', level: 80, sortOrder: 17 },
];

export const defaultExperiences = [
  {
    company: 'Nexora Digital',
    role: 'Katta full-stack dasturchi',
    roleEn: 'Senior Full-Stack Developer',
    roleRu: 'Senior Full-Stack разработчик',
    companyUrl: 'https://example.com',
    location: 'Toshkent (masofadan)',
    startDate: '2023-03-01',
    endDate: null,
    isCurrent: true,
    description:
      'SaaS mahsulotlar jamoasida arxitektura qarorlari, API dizayni va murakkab interfeyslarni ishlab chiqishga mas’ulman.',
    descriptionEn:
      'Leading architecture decisions, API design and complex interface development for a SaaS product team.',
    descriptionRu:
      'Отвечаю за архитектурные решения, проектирование API и разработку сложных интерфейсов в команде SaaS-продукта.',
    highlights: [
      'Mahsulotning asosiy API va ma’lumotlar modelini qayta loyihalash — javob vaqti 40% ga qisqardi',
      'React va TypeScript asosidagi dizayn tizimini yaratish va jamoaga joriy etish',
      'CI/CD, test qamrovi va kod ko‘rib chiqish madaniyatini yo‘lga qo‘yish',
    ],
    sortOrder: 1,
  },
  {
    company: 'Silk Road Tech',
    role: 'Full-stack dasturchi',
    roleEn: 'Full-Stack Developer',
    roleRu: 'Full-Stack разработчик',
    companyUrl: null,
    location: 'Toshkent',
    startDate: '2021-06-01',
    endDate: '2023-02-01',
    isCurrent: false,
    description:
      'Mijozlar uchun veb-ilovalar va ichki biznes vositalarini noldan yaratdim: buyurtmalar, to‘lovlar va hisobotlar bilan ishlash.',
    descriptionEn:
      'Built client web applications and internal business tools from scratch: orders, payments and reporting.',
    descriptionRu:
      'Создавал клиентские веб-приложения и внутренние бизнес-инструменты с нуля: заказы, платежи и отчётность.',
    highlights: [
      '10 dan ortiq mijoz loyihasini ishga tushirish',
      'To‘lov tizimlari bilan integratsiyani yo‘lga qo‘yish',
      'Kichik jamoa uchun texnik yetakchilik qilish',
    ],
    sortOrder: 2,
  },
  {
    company: 'Pixel Studio',
    role: 'Frontend dasturchi',
    roleEn: 'Frontend Developer',
    roleRu: 'Frontend-разработчик',
    companyUrl: null,
    location: 'Toshkent',
    startDate: '2020-01-01',
    endDate: '2021-05-01',
    isCurrent: false,
    description:
      'Dizaynerlar bilan yaqin hamkorlikda yuqori sifatli landing sahifalar va korporativ saytlarni kodga aylantirdim.',
    descriptionEn:
      'Worked closely with designers to turn high-quality landing pages and corporate websites into code.',
    descriptionRu:
      'В тесном сотрудничестве с дизайнерами превращал качественные лендинги и корпоративные сайты в код.',
    highlights: [
      'Sahifa yuklanish tezligini o‘rtacha 2 baravar yaxshilash',
      'Qayta ishlatiladigan komponentlar kutubxonasini yaratish',
    ],
    sortOrder: 3,
  },
];

export const defaultEducation = [
  {
    institution: 'Toshkent axborot texnologiyalari universiteti',
    degree: 'Kompyuter injiniringi bakalavri',
    degreeEn: 'B.Sc. in Computer Engineering',
    degreeRu: 'Бакалавр компьютерной инженерии',
    fieldOfStudy: 'Dasturiy injiniring',
    location: 'Toshkent, O‘zbekiston',
    startDate: '2016-09-01',
    endDate: '2020-06-30',
    description: 'Dasturiy ta’minot muhandisligi, algoritmlar va ma’lumotlar bazalari bo‘yicha chuqurlashtirilgan kurslar.',
    sortOrder: 1,
  },
  {
    institution: 'IT Park Academy',
    degree: 'Full-Stack Web Development',
    degreeEn: 'Full-Stack Web Development',
    degreeRu: 'Full-Stack веб-разработка',
    fieldOfStudy: 'Amaliy dasturlash',
    location: 'Toshkent, O‘zbekiston',
    startDate: '2020-09-01',
    endDate: '2021-03-01',
    description: 'JavaScript, Node.js va React bo‘yicha intensiv amaliy kurs.',
    sortOrder: 2,
  },
];

export const defaultCertificates = [
  {
    title: 'AWS Certified Cloud Practitioner',
    issuer: 'Amazon Web Services',
    issueDate: '2023-05-15',
    expiryDate: '2026-05-15',
    credentialId: 'AWS-CP-000000',
    credentialUrl: 'https://aws.amazon.com/certification/',
    sortOrder: 1,
  },
  {
    title: 'Meta Front-End Developer Professional Certificate',
    issuer: 'Coursera · Meta',
    issueDate: '2022-08-20',
    expiryDate: null,
    credentialId: 'META-FE-000000',
    credentialUrl: 'https://www.coursera.org/professional-certificates/meta-front-end-developer',
    sortOrder: 2,
  },
  {
    title: 'PostgreSQL for Developers',
    issuer: 'EnterpriseDB University',
    issueDate: '2022-02-10',
    expiryDate: null,
    credentialId: null,
    credentialUrl: null,
    sortOrder: 3,
  },
];

export const defaultProjects = [
  {
    slug: 'nexus-analytics',
    title: 'Nexus Analytics',
    titleEn: 'Nexus Analytics',
    titleRu: 'Nexus Analytics',
    shortDescription:
      'Real vaqtda biznes ko‘rsatkichlarini kuzatish uchun zamonaviy SaaS analitika paneli.',
    shortDescriptionEn:
      'A modern SaaS analytics dashboard for monitoring business metrics in real time.',
    shortDescriptionRu:
      'Современная SaaS-панель аналитики для отслеживания бизнес-метрик в реальном времени.',
    description:
      "Nexus Analytics — kichik va o‘rta biznes uchun mo‘ljallangan analitika platformasi. U turli manbalardan kelgan ma’lumotlarni yagona panelda birlashtiradi, o‘sish tendensiyalarini ko‘rsatadi va jamoa a’zolariga rollarga asoslangan hisobotlarni taqdim etadi.\n\nLoyihada React va TypeScript asosidagi interfeys, Node.js REST API, PostgreSQL ma’lumotlar bazasi va Prisma ORM ishlatilgan. Grafiklar Recharts kutubxonasi yordamida real vaqtda yangilanadi.",
    descriptionEn:
      'Nexus Analytics is an analytics platform for small and medium businesses. It unifies data from multiple sources in one dashboard, surfaces growth trends and delivers role-based reports to team members.\n\nThe product uses a React + TypeScript interface, a Node.js REST API, PostgreSQL and Prisma ORM. Charts update in real time with Recharts.',
    descriptionRu:
      'Nexus Analytics — аналитическая платформа для малого и среднего бизнеса. Она объединяет данные из разных источников на одной панели, показывает тенденции роста и предоставляет отчёты с ролевым доступом.\n\nВ проекте использованы интерфейс на React и TypeScript, REST API на Node.js, PostgreSQL и Prisma ORM. Графики обновляются в реальном времени с помощью Recharts.',
    technologies: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Prisma', 'Recharts'],
    categorySlug: 'web-apps',
    githubUrl: 'https://github.com/avazbek/nexus-analytics',
    liveUrl: 'https://example.com/nexus-analytics',
    featured: true,
    sortOrder: 1,
    publishedAt: '2025-02-10T09:00:00.000Z',
    gallery: [],
  },
  {
    slug: 'zamin-travel',
    title: 'Zamin Travel',
    titleEn: 'Zamin Travel',
    titleRu: 'Zamin Travel',
    shortDescription:
      'O‘zbekiston bo‘ylab sayohatlarni rejalashtirish va bron qilish uchun veb-platforma.',
    shortDescriptionEn:
      'A web platform for planning and booking trips across Uzbekistan.',
    shortDescriptionRu:
      'Веб-платформа для планирования и бронирования путешествий по Узбекистану.',
    description:
      "Zamin Travel sayyohlarga yo‘nalishlar, mehmonxonalar va mahalliy tajribalarni bitta joyda topishga yordam beradi. Foydalanuvchilar o‘z marshrutlarini tuzishlari, sevimli joylarni saqlashlari va bron qilishlari mumkin.\n\nLoyihaning yuragi — qidiruv va tavsiya tizimi. Backend Node.js va PostgreSQL asosida qurilgan, to‘lovlar uchun xavfsiz integratsiya ko‘zda tutilgan.",
    descriptionEn:
      'Zamin Travel helps travellers discover destinations, hotels and local experiences in one place. Users can build itineraries, save favourites and make bookings.\n\nAt the heart of the platform is search and recommendations. The backend is built on Node.js and PostgreSQL with a secure payment integration.',
    descriptionRu:
      'Zamin Travel помогает путешественникам находить направления, отели и локальные впечатления в одном месте. Пользователи могут составлять маршруты, сохранять избранное и бронировать.\n\nВ основе платформы — поиск и рекомендации. Бэкенд построен на Node.js и PostgreSQL с защищённой интеграцией платежей.',
    technologies: ['React', 'Node.js', 'PostgreSQL', 'Stripe', 'Mapbox'],
    categorySlug: 'web-apps',
    githubUrl: 'https://github.com/avazbek/zamin-travel',
    liveUrl: 'https://example.com/zamin-travel',
    featured: true,
    sortOrder: 2,
    publishedAt: '2024-11-22T09:00:00.000Z',
    gallery: [],
  },
  {
    slug: 'devpulse-cli',
    title: 'DevPulse CLI',
    titleEn: 'DevPulse CLI',
    titleRu: 'DevPulse CLI',
    shortDescription:
      'Loyihalar holatini kuzatish, testlarni ishga tushirish va hisobotlarni avtomatlashtiruvchi buyruq qatori vositasi.',
    shortDescriptionEn:
      'A command-line tool that tracks project health, runs tests and automates reports.',
    shortDescriptionRu:
      'Инструмент командной строки для мониторинга проектов, запуска тестов и автоматизации отчётов.',
    description:
      "DevPulse CLI dasturchilarning kundalik ishini yengillashtiradi: bir nechta repozitoriy holatini tekshiradi, testlarni ishga tushiradi va natijalarni tushunarli hisobot ko‘rinishida taqdim etadi.\n\n vosita Node.js va TypeScript’da yozilgan, kengaytiriladigan plagin tizimiga ega va Vitest bilan to‘liq qoplangan.",
    descriptionEn:
      'DevPulse CLI simplifies everyday developer work: it checks the health of multiple repositories, runs test suites and presents results in a readable report.\n\nWritten in Node.js and TypeScript, it ships with an extensible plugin system and full Vitest coverage.',
    descriptionRu:
      'DevPulse CLI упрощает ежедневную работу разработчика: проверяет состояние нескольких репозиториев, запускает тесты и представляет результаты в понятном отчёте.\n\nИнструмент написан на Node.js и TypeScript, имеет расширяемую систему плагинов и полное покрытие тестами Vitest.',
    technologies: ['Node.js', 'TypeScript', 'Commander.js', 'Vitest'],
    categorySlug: 'developer-tools',
    githubUrl: 'https://github.com/avazbek/devpulse-cli',
    liveUrl: null,
    featured: true,
    sortOrder: 3,
    publishedAt: '2025-05-05T09:00:00.000Z',
    gallery: [],
  },
  {
    slug: 'saffron-pos',
    title: 'Saffron POS',
    titleEn: 'Saffron POS',
    titleRu: 'Saffron POS',
    shortDescription:
      'Kichik do‘konlar uchun oflayn ishlay oladigan savdo va ombor hisobi tizimi.',
    shortDescriptionEn:
      'An offline-capable point-of-sale and inventory system for small shops.',
    shortDescriptionRu:
      'Система кассовых продаж и складского учёта для небольших магазинов с офлайн-режимом.',
    description:
      "Saffron POS kichik savdo nuqtalariga chek chiqarish, qoldiqlarni kuzatish va kunlik hisobotlarni yuritish imkonini beradi. Internet uzilganda ham ishlashda davom etadi va aloqa tiklanganida ma’lumotlarni sinxronlaydi.\n\nIlova React asosida yozilgan, IndexedDB orqali oflayn saqlash va Node.js API bilan sinxronizatsiya amalga oshirilgan.",
    descriptionEn:
      'Saffron POS helps small retail businesses issue receipts, track stock and review daily reports. It keeps working when the internet drops and syncs data once connectivity returns.\n\nBuilt with React, it uses IndexedDB for offline storage and a Node.js API for synchronisation.',
    descriptionRu:
      'Saffron POS помогает небольшим магазинам печатать чеки, отслеживать остатки и вести дневные отчёты. Система продолжает работать без интернета и синхронизирует данные после восстановления связи.\n\nПриложение написано на React, использует IndexedDB для офлайн-хранения и Node.js API для синхронизации.',
    technologies: ['React', 'PWA', 'IndexedDB', 'Node.js', 'PostgreSQL'],
    categorySlug: 'web-apps',
    githubUrl: 'https://github.com/avazbek/saffron-pos',
    liveUrl: 'https://example.com/saffron-pos',
    featured: false,
    sortOrder: 4,
    publishedAt: '2024-06-18T09:00:00.000Z',
    gallery: [],
  },
  {
    slug: 'aurora-ui',
    title: 'Aurora UI Kit',
    titleEn: 'Aurora UI Kit',
    titleRu: 'Aurora UI Kit',
    shortDescription:
      'React va Tailwind uchun moslashuvchan, qorong‘u mavzuga yo‘naltirilgan ochiq kodli komponentlar to‘plami.',
    shortDescriptionEn:
      'An accessible, dark-first open-source React and Tailwind component collection.',
    shortDescriptionRu:
      'Открытый набор доступных React- и Tailwind-компонентов с тёмной темой по умолчанию.',
    description:
      "Aurora UI Kit — tez prototiplash va ishonchli interfeyslar uchun mo‘ljallangan komponentlar kutubxonasi. Har bir komponent klaviatura bilan boshqarish va ekran o‘quvchilarga moslashtirilgan.\n\nKutubxona Framer Motion animatsiyalaridan foydalanadi va prefers-reduced-motion sozlamasini hurmat qiladi.",
    descriptionEn:
      'Aurora UI Kit is a component library built for rapid prototyping and dependable interfaces. Every component supports keyboard navigation and screen readers.\n\nThe library uses Framer Motion and respects prefers-reduced-motion.',
    descriptionRu:
      'Aurora UI Kit — библиотека компонентов для быстрого прототипирования и надёжных интерфейсов. Каждый компонент поддерживает клавиатурную навигацию и экранные дикторы.\n\nБиблиотека использует Framer Motion и учитывает prefers-reduced-motion.',
    technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Framer Motion', 'Radix UI'],
    categorySlug: 'open-source',
    githubUrl: 'https://github.com/avazbek/aurora-ui',
    liveUrl: 'https://example.com/aurora-ui',
    featured: true,
    sortOrder: 5,
    publishedAt: '2025-01-15T09:00:00.000Z',
    gallery: [],
  },
  {
    slug: 'tutorly',
    title: 'Tutorly',
    titleEn: 'Tutorly',
    titleRu: 'Tutorly',
    shortDescription:
      'Repetitorlar va o‘quvchilarni bog‘lovchi mobil ta’lim ilovasi.',
    shortDescriptionEn:
      'A mobile learning app connecting tutors and students.',
    shortDescriptionRu:
      'Мобильное образовательное приложение, объединяющее репетиторов и учеников.',
    description:
      "Tutorly o‘quvchilarga o‘z darajasiga mos repetitorni topish, onlayn darslarni rejalashtirish va to‘lovlarni boshqarish imkonini beradi. Repetitorlar uchun esa profil, taqvim va daromad statistikasi mavjud.\n\nIlova React Native’da yozilgan bo‘lib, Node.js API va PostgreSQL bilan ishlaydi.",
    descriptionEn:
      'Tutorly lets students find tutors that match their level, schedule online lessons and manage payments. Tutors get profiles, a calendar and earnings statistics.\n\nBuilt with React Native, the app talks to a Node.js API and PostgreSQL.',
    descriptionRu:
      'Tutorly помогает ученикам находить подходящих репетиторов, планировать онлайн-занятия и управлять оплатой. У репетиторов есть профили, календарь и статистика доходов.\n\nПриложение написано на React Native и работает с Node.js API и PostgreSQL.',
    technologies: ['React Native', 'Expo', 'Node.js', 'PostgreSQL', 'Socket.IO'],
    categorySlug: 'mobile-apps',
    githubUrl: 'https://github.com/avazbek/tutorly',
    liveUrl: null,
    featured: false,
    sortOrder: 6,
    publishedAt: '2024-09-01T09:00:00.000Z',
    gallery: [],
  },
];

export const defaultApplications = [
  {
    slug: 'focus-flow',
    name: 'Focus Flow',
    nameEn: 'Focus Flow',
    nameRu: 'Focus Flow',
    shortDescription:
      'Chuqur ishlash uchun Pomodoro taymeri, bloklash ro‘yxati va kunlik statistika.',
    shortDescriptionEn:
      'A Pomodoro timer, block list and daily statistics for deep work.',
    shortDescriptionRu:
      'Помодоро-таймер, список блокировок и дневная статистика для глубокой работы.',
    description:
      "Focus Flow — diqqatni jamlashga yordam beradigan minimalist desktop ilova. Pomodoro sikllarini sozlang, chalg‘ituvchi saytlarni bloklang va kunlik natijalaringizni kuzatib boring.\n\nIlova oflayn ishlaydi, ma’lumotlarni faqat sizning qurilmangizda saqlaydi va tizim bildirishnomalarini qo‘llab-quvvatlaydi.",
    descriptionEn:
      'Focus Flow is a minimalist desktop app that helps you concentrate. Configure Pomodoro cycles, block distracting sites and track your daily progress.\n\nThe app works offline, stores data only on your device and supports native notifications.',
    descriptionRu:
      'Focus Flow — минималистичное настольное приложение для концентрации. Настраивайте циклы Pomodoro, блокируйте отвлекающие сайты и следите за прогрессом.\n\nПриложение работает офлайн, хранит данные только на вашем устройстве и поддерживает системные уведомления.',
    categorySlug: 'productivity',
    platforms: ['WINDOWS', 'MACOS', 'LINUX'],
    latestVersion: '2.4.1',
    fileSizeBytes: 90_177_536,
    releaseDate: '2025-04-12',
    changelog:
      "## 2.4.1\n- Windows 11 uchun yangi tizim tepsisi rejimi\n- Taymer sinxronizatsiyasidagi xatolik tuzatildi\n\n## 2.4.0\n- Bloklash ro‘yxatini import/eksport qilish\n- Yapon va o‘zbek tillari qo‘shildi",
    systemRequirements:
      'Windows 10+ / macOS 12+ / Ubuntu 22.04+\n4 GB RAM · 200 MB bo‘sh joy · Internet talab qilinmaydi',
    developerName: 'Avazbek',
    developerUrl: 'https://avazbek.dev',
    githubUrl: 'https://github.com/avazbek/focus-flow',
    demoUrl: 'https://example.com/focus-flow',
    featured: true,
    sortOrder: 1,
    publishedAt: '2024-03-01T09:00:00.000Z',
    screenshots: [],
    versions: [
      { version: '2.4.1', releaseDate: '2025-04-12', fileSizeBytes: 90_177_536, isLatest: true, releaseNotes: 'Tizim tepsisi rejimi va xatolik tuzatishlari.' },
      { version: '2.4.0', releaseDate: '2025-02-03', fileSizeBytes: 89_128_960, isLatest: false, releaseNotes: 'Import/eksport va yangi tillar.' },
      { version: '2.3.0', releaseDate: '2024-11-20', fileSizeBytes: 87_031_808, isLatest: false, releaseNotes: 'Yangi statistik panel.' },
    ],
  },
  {
    slug: 'clipvault',
    name: 'ClipVault',
    nameEn: 'ClipVault',
    nameRu: 'ClipVault',
    shortDescription:
      'Bufer tarixi, kod snippet’lari va tez qidiruvga ega aqlli clipboard menejeri.',
    shortDescriptionEn:
      'A smart clipboard manager with history, code snippets and instant search.',
    shortDescriptionRu:
      'Умный менеджер буфера обмена с историей, сниппетами кода и быстрым поиском.',
    description:
      "ClipVault nusxalagan hamma narsangizni saqlab qoladi va global qidiruv orqali bir zumda topib beradi. Kod snippet’larini guruhlang, tez-tez ishlatadigan matnlaringizni yulduzcha bilan belgilang va klaviatura yordamida boshqaring.\n\nMaxfiylik birinchi o‘rinda: parol maydonlaridan nusxa olingan ma’lumotlar avtomatik ravishda e’tiborsiz qoldiriladi va barcha yozuvlar qurilmada shifrlangan holda saqlanadi.",
    descriptionEn:
      'ClipVault remembers everything you copy and finds it instantly with global search. Group code snippets, star frequently used text and control everything from the keyboard.\n\nPrivacy comes first: data copied from password fields is ignored automatically and all entries are stored encrypted on your device.',
    descriptionRu:
      'ClipVault запоминает всё скопированное и мгновенно находит нужное через глобальный поиск. Группируйте сниппеты кода, добавляйте часто используемый текст в избранное и управляйте всем с клавиатуры.\n\nПриватность прежде всего: данные из полей паролей игнорируются автоматически, а все записи хранятся на устройстве в зашифрованном виде.',
    categorySlug: 'developer-tools',
    platforms: ['WINDOWS', 'MACOS'],
    latestVersion: '1.8.0',
    fileSizeBytes: 44_040_192,
    releaseDate: '2025-06-02',
    changelog:
      "## 1.8.0\n- Global qidiruv tezlashtirildi\n- Snippet’lar uchun papkalar\n- macOS uchun Universal Binary\n\n## 1.7.2\n- Xotira sarfi optimallashtirildi",
    systemRequirements: 'Windows 10+ / macOS 13+\n4 GB RAM · 150 MB bo‘sh joy',
    developerName: 'Avazbek',
    developerUrl: 'https://avazbek.dev',
    githubUrl: 'https://github.com/avazbek/clipvault',
    demoUrl: null,
    featured: true,
    sortOrder: 2,
    publishedAt: '2024-08-15T09:00:00.000Z',
    screenshots: [],
    versions: [
      { version: '1.8.0', releaseDate: '2025-06-02', fileSizeBytes: 44_040_192, isLatest: true, releaseNotes: 'Tezroq qidiruv, snippet papkalari.' },
      { version: '1.7.2', releaseDate: '2025-01-18', fileSizeBytes: 43_253_760, isLatest: false, releaseNotes: 'Xotira optimizatsiyasi.' },
    ],
  },
  {
    slug: 'pocket-ledger',
    name: 'Pocket Ledger',
    nameEn: 'Pocket Ledger',
    nameRu: 'Pocket Ledger',
    shortDescription:
      'Shaxsiy byudjetni oddiy usulda yuritish uchun Android ilova.',
    shortDescriptionEn:
      'An Android app for tracking your personal budget the simple way.',
    shortDescriptionRu:
      'Android-приложение для простого ведения личного бюджета.',
    description:
      "Pocket Ledger daromad va xarajatlarni tez kiritish, kategoriyalar bo‘yicha tahlil qilish va oylik limitlarni nazorat qilish imkonini beradi. Ma’lumotlar bulutga yuborilmaydi — hammasi telefonda saqlanadi.\n\nIlova Material You dizaynini qo‘llab-quvvatlaydi va CSV formatida eksport qilishga imkon beradi.",
    descriptionEn:
      'Pocket Ledger makes it easy to record income and expenses, analyse them by category and stay within monthly limits. Your data never goes to the cloud — everything stays on the phone.\n\nThe app supports Material You design and lets you export to CSV.',
    descriptionRu:
      'Pocket Ledger помогает быстро записывать доходы и расходы, анализировать их по категориям и соблюдать месячные лимиты. Данные не отправляются в облако — всё хранится на телефоне.\n\nПриложение поддерживает Material You и экспорт в CSV.',
    categorySlug: 'mobile',
    platforms: ['ANDROID'],
    latestVersion: '3.1.2',
    fileSizeBytes: 29_360_128,
    releaseDate: '2025-03-20',
    changelog:
      "## 3.1.2\n- Android 15 uchun moslashtirildi\n- Takrorlanuvchi to‘lovlar bo‘yicha xatolik tuzatildi\n\n## 3.1.0\n- Oylik limitlar va bildirishnomalar",
    systemRequirements: 'Android 9.0 yoki undan yuqori\n50 MB bo‘sh joy',
    developerName: 'Avazbek',
    developerUrl: 'https://avazbek.dev',
    githubUrl: null,
    demoUrl: null,
    featured: false,
    sortOrder: 3,
    publishedAt: '2024-05-10T09:00:00.000Z',
    screenshots: [],
    versions: [
      { version: '3.1.2', releaseDate: '2025-03-20', fileSizeBytes: 29_360_128, isLatest: true, releaseNotes: 'Android 15 va xatolik tuzatishlari.' },
      { version: '3.1.0', releaseDate: '2025-01-08', fileSizeBytes: 29_098_000, isLatest: false, releaseNotes: 'Oylik limitlar.' },
    ],
  },
  {
    slug: 'json-lens',
    name: 'JSON Lens',
    nameEn: 'JSON Lens',
    nameRu: 'JSON Lens',
    shortDescription:
      'Katta JSON fayllarni ko‘rish, qidirish va formatlash uchun tezkor vosita.',
    shortDescriptionEn:
      'A fast tool to view, search and format large JSON files.',
    shortDescriptionRu:
      'Быстрый инструмент для просмотра, поиска и форматирования больших JSON-файлов.',
    description:
      "JSON Lens — dasturchilar uchun kundalik yordamchi. Katta hajmdagi JSON javoblarni daraxt ko‘rinishida ko‘ring, yo‘l (path) bo‘yicha nusxa oling, JSONPath orqali qidiring va natijani formatlab saqlang.\n\nVeb-versiya brauzerda to‘liq oflayn ishlaydi, desktop versiyalari esa fayllarni to‘g‘ridan-to‘g‘ri ochish imkonini beradi.",
    descriptionEn:
      'JSON Lens is an everyday helper for developers. Inspect large JSON responses as a tree, copy paths, query with JSONPath and save formatted output.\n\nThe web version runs fully offline in the browser, while desktop builds open files directly.',
    descriptionRu:
      'JSON Lens — ежедневный помощник разработчика. Просматривайте большие JSON-ответы в виде дерева, копируйте пути, ищите через JSONPath и сохраняйте отформатированный результат.\n\nВеб-версия полностью работает офлайн в браузере, а настольные сборки открывают файлы напрямую.',
    categorySlug: 'developer-tools',
    platforms: ['WEB', 'WINDOWS', 'MACOS', 'LINUX'],
    latestVersion: '1.2.0',
    fileSizeBytes: 18_874_368,
    releaseDate: '2025-05-28',
    changelog:
      "## 1.2.0\n- JSONPath qidiruvi qo‘shildi\n- Katta fayllar uchun virtual ro‘yxat\n\n## 1.1.0\n- Mavzu: qorong‘u / yorug‘\n- Klaviatura yorliqlari",
    systemRequirements: 'Zamonaviy brauzer yoki Windows 10+ / macOS 12+ / Linux\n2 GB RAM',
    developerName: 'Avazbek',
    developerUrl: 'https://avazbek.dev',
    githubUrl: 'https://github.com/avazbek/json-lens',
    demoUrl: 'https://example.com/json-lens',
    featured: true,
    sortOrder: 4,
    publishedAt: '2024-10-05T09:00:00.000Z',
    screenshots: [],
    versions: [
      { version: '1.2.0', releaseDate: '2025-05-28', fileSizeBytes: 18_874_368, isLatest: true, releaseNotes: 'JSONPath va virtual ro‘yxat.' },
      { version: '1.1.0', releaseDate: '2024-12-12', fileSizeBytes: 18_120_000, isLatest: false, releaseNotes: 'Mavzular va yorliqlar.' },
    ],
  },
];

export const defaultBlogPosts = [
  {
    slug: 'react-19-amaliyotda',
    title: 'React 19 amaliyotda: yangi imkoniyatlar va ehtiyotkorlik',
    titleEn: 'React 19 in practice: new capabilities and things to watch',
    titleRu: 'React 19 на практике: новые возможности и на что обратить внимание',
    excerpt:
      'Actions, use() va yangi hook’lar kodni qanday soddalashtiradi — va qayerda ehtiyot bo‘lish kerak.',
    excerptEn:
      'How Actions, use() and the new hooks simplify code — and where to stay careful.',
    excerptRu:
      'Как Actions, use() и новые хуки упрощают код — и где стоит быть осторожным.',
    content:
      "React 19 bilan birga kelgan eng katta o‘zgarishlardan biri — **Actions** tushunchasi. Formalar bilan ishlashda endi yuklanish holatini, xatolarni va optimistik yangilanishlarni qo‘lda boshqarish shart emas.\n\n## useActionState\n\n```tsx\nconst [state, formAction, isPending] = useActionState(submitForm, initialState);\n```\n\nBu hook forma yuborilganda avtomatik ravishda `isPending` holatini beradi va natijani state’ga yozadi.\n\n## use() va Suspense\n\n`use()` promisni komponent ichida o‘qish imkonini beradi. Suspense bilan birga ma’lumot yuklanishini juda sodda tashkil qilish mumkin.\n\n## Nimaga ehtiyot bo‘lish kerak\n\n- Kutubxonalar React 19 bilan mosligini tekshiring.\n- Server va klient komponentlari chegarasini aniq belgilang.\n- Eski `forwardRef` o‘rniga `ref` propdan foydalanish mumkin, lekin barcha kutubxonalar hali yangilanmagan bo‘lishi mumkin.\n\nXulosa: React 19 — bu kichik yangilanish emas, balki forma va ma’lumot oqimini qayta o‘ylash uchun imkoniyat.",
    contentEn:
      "One of the biggest changes that arrived with React 19 is the **Actions** concept. With forms, you no longer have to manage loading state, errors and optimistic updates by hand.\n\n## useActionState\n\n```tsx\nconst [state, formAction, isPending] = useActionState(submitForm, initialState);\n```\n\nThe hook automatically gives you `isPending` while the form is submitting and stores the result in state.\n\n## use() and Suspense\n\n`use()` lets a component read a promise. Combined with Suspense, it makes loading data remarkably simple.\n\n## Things to watch\n\n- Verify that your libraries are compatible with React 19.\n- Define the boundary between server and client components clearly.\n- You can use the `ref` prop instead of `forwardRef`, but not every library has been updated yet.\n\nBottom line: React 19 is not a minor update — it is an opportunity to rethink forms and data flow.",
    contentRu:
      'Одно из главных изменений React 19 — концепция **Actions**. При работе с формами больше не нужно вручную управлять состоянием загрузки, ошибками и оптимистичными обновлениями.\n\n## useActionState\n\n```tsx\nconst [state, formAction, isPending] = useActionState(submitForm, initialState);\n```\n\nХук автоматически предоставляет `isPending` во время отправки формы и сохраняет результат в состояние.\n\n## use() и Suspense\n\n`use()` позволяет компоненту читать промис. Вместе с Suspense это заметно упрощает загрузку данных.\n\n## На что обратить внимание\n\n- Проверьте совместимость библиотек с React 19.\n- Чётко определяйте границу между серверными и клиентскими компонентами.\n- Вместо `forwardRef` можно использовать проп `ref`, но не все библиотеки ещё обновились.\n\nИтог: React 19 — не минорное обновление, а возможность переосмыслить формы и потоки данных.',
    categorySlug: 'engineering',
    tags: ['React', 'TypeScript', 'Frontend'],
    readingMinutes: 6,
    featured: true,
    publishedAt: '2025-05-12T09:00:00.000Z',
  },
  {
    slug: 'postgresql-sorovlarini-optimallashtirish',
    title: 'PostgreSQL so‘rovlarini optimallashtirishning 7 amaliy usuli',
    titleEn: '7 practical ways to optimise PostgreSQL queries',
    titleRu: '7 практических способов оптимизации запросов PostgreSQL',
    excerpt:
      'Indekslardan EXPLAIN ANALYZE gacha — sekin so‘rovlarni qanday topish va tezlashtirish mumkin.',
    excerptEn:
      'From indexes to EXPLAIN ANALYZE — how to find and speed up slow queries.',
    excerptRu:
      'От индексов до EXPLAIN ANALYZE — как находить и ускорять медленные запросы.',
    content:
      "Sekin so‘rov — bu deyarli har doim noto‘g‘ri indeks yoki ortiqcha ma’lumot yuklashning belgisidir. Quyida amalda sinovdan o‘tgan 7 usul.\n\n## 1. Avval o‘lchang\n\n`EXPLAIN (ANALYZE, BUFFERS)` natijasini o‘qishni o‘rganing. Seq Scan katta jadvalda har doim ham yomon emas, lekin ko‘pincha indeks yetishmayotganini bildiradi.\n\n## 2. Kompozit indekslar tartibi\n\nIndeksdagi ustunlar tartibi muhim: avval tenglik sharti bilan filtrlanadigan ustunlar, keyin diapazon uchun ishlatiladiganlar.\n\n## 3. Faqat kerakli ustunlarni tanlang\n\n`SELECT *` o‘rniga aniq ustunlar ro‘yxatini bering — bu tarmoq va xotira sarfini kamaytiradi.\n\n## 4. N+1 muammosidan qoching\n\nORM ishlatganda bog‘langan yozuvlarni bitta so‘rovda olish uchun `include` yoki `JOIN` dan foydalaning.\n\n## 5. Sahifalash uchun keyset ishlating\n\nKatta jadvalda `OFFSET` sekinlashadi. `WHERE id < :lastId ORDER BY id DESC LIMIT 20` ancha barqaror ishlaydi.\n\n## 6. Indekslarni kuzatib boring\n\nIshlatilmaydigan indekslar yozishni sekinlashtiradi. `pg_stat_user_indexes` orqali ulardan foydalanish statistikasini tekshirib turing.\n\n## 7. Connection pooling\n\nServerless muhitda har bir so‘rovga yangi ulanish ochish xatoga olib keladi. Pooler (masalan, PgBouncer) dan foydalaning.",
    contentEn:
      'A slow query is almost always a sign of a missing index or fetching too much data. Here are seven techniques proven in practice.\n\n## 1. Measure first\n\nLearn to read `EXPLAIN (ANALYZE, BUFFERS)`. A Seq Scan on a large table is not always bad, but it often points to a missing index.\n\n## 2. Composite index order\n\nColumn order in an index matters: equality-filtered columns first, range columns afterwards.\n\n## 3. Select only the columns you need\n\nList columns explicitly instead of `SELECT *` — it reduces network and memory usage.\n\n## 4. Avoid the N+1 problem\n\nWith an ORM, use `include` or a `JOIN` to fetch related records in a single query.\n\n## 5. Use keyset pagination\n\n`OFFSET` gets slow on large tables. `WHERE id < :lastId ORDER BY id DESC LIMIT 20` stays stable.\n\n## 6. Audit your indexes\n\nUnused indexes slow down writes. Check usage statistics in `pg_stat_user_indexes` regularly.\n\n## 7. Connection pooling\n\nOpening a new connection per request fails in serverless environments. Use a pooler such as PgBouncer.',
    contentRu:
      'Медленный запрос почти всегда указывает на отсутствующий индекс или загрузку лишних данных. Ниже — семь проверенных на практике приёмов.\n\n## 1. Сначала измерьте\n\nНаучитесь читать `EXPLAIN (ANALYZE, BUFFERS)`. Seq Scan по большой таблице не всегда плох, но часто говорит об отсутствующем индексе.\n\n## 2. Порядок колонок в составном индексе\n\nПорядок важен: сначала колонки с условием равенства, затем колонки для диапазонов.\n\n## 3. Выбирайте только нужные колонки\n\nПеречисляйте колонки явно вместо `SELECT *` — это снижает нагрузку на сеть и память.\n\n## 4. Избегайте проблемы N+1\n\nПри работе с ORM используйте `include` или `JOIN`, чтобы получать связанные записи одним запросом.\n\n## 5. Keyset-пагинация\n\n`OFFSET` замедляется на больших таблицах. `WHERE id < :lastId ORDER BY id DESC LIMIT 20` работает стабильно.\n\n## 6. Следите за индексами\n\nНеиспользуемые индексы замедляют запись. Регулярно проверяйте статистику в `pg_stat_user_indexes`.\n\n## 7. Пул соединений\n\nВ serverless-среде открытие нового соединения на каждый запрос приводит к ошибкам. Используйте пулер, например PgBouncer.',
    categorySlug: 'databases',
    tags: ['PostgreSQL', 'Performance', 'Backend'],
    readingMinutes: 8,
    featured: true,
    publishedAt: '2025-03-02T09:00:00.000Z',
  },
  {
    slug: 'cloudflare-r2-bilan-fayl-saqlash',
    title: 'Cloudflare R2 bilan fayllarni xavfsiz saqlash',
    titleEn: 'Storing files securely with Cloudflare R2',
    titleRu: 'Безопасное хранение файлов с Cloudflare R2',
    excerpt:
      'S3-mos API, imzolangan havolalar va maxfiy kalitlarni frontenddan yashirish haqida.',
    excerptEn:
      'S3-compatible API, signed URLs and keeping secret keys out of the frontend.',
    excerptRu:
      'S3-совместимый API, подписанные ссылки и защита секретных ключей от фронтенда.',
    content:
      "Cloudflare R2 — S3 bilan mos keladigan obyekt saqlash xizmati bo‘lib, chiqish trafigi uchun to‘lov talab qilmaydi. Statik fayllar va ilova yuklamalari uchun ajoyib tanlov.\n\n## Nima uchun imzolangan havolalar?\n\nMaxfiy bucket’dagi fayllarni to‘g‘ridan-to‘g‘ri ochish mumkin emas. Buning o‘rniga backend qisqa muddatli imzolangan URL yaratadi va foydalanuvchini o‘sha manzilga yo‘naltiradi.\n\n```ts\nconst url = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 300 });\n```\n\n## Kalitlarni himoya qilish\n\n- `R2_SECRET_ACCESS_KEY` hech qachon frontend kodiga tushmasligi kerak.\n- Fayl nomini foydalanuvchidan emas, serverdan generatsiya qiling.\n- MIME turi va hajmni serverda tekshiring.\n- Ommaviy fayllar uchun alohida `R2_PUBLIC_URL` dan foydalaning.\n\n## Xulosa\n\nR2 integratsiyasi oddiy, lekin xavfsizlik to‘liq backend javobgarligida qoladi.",
    contentEn:
      'Cloudflare R2 is an S3-compatible object storage service with no egress fees. It is an excellent choice for static assets and application downloads.\n\n## Why signed URLs?\n\nFiles in a private bucket cannot be opened directly. Instead, the backend creates a short-lived signed URL and redirects the user there.\n\n```ts\nconst url = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 300 });\n```\n\n## Protecting keys\n\n- `R2_SECRET_ACCESS_KEY` must never reach frontend code.\n- Generate file names on the server, never from user input.\n- Validate MIME type and size on the server.\n- Use a separate `R2_PUBLIC_URL` for public assets.\n\n## Conclusion\n\nR2 integration is simple, but security remains entirely the backend’s responsibility.',
    contentRu:
      'Cloudflare R2 — S3-совместимое объектное хранилище без платы за исходящий трафик. Отличный выбор для статики и загрузок приложений.\n\n## Зачем подписанные ссылки?\n\nФайлы в приватном бакете нельзя открыть напрямую. Вместо этого бэкенд создаёт кратковременную подписанную ссылку и перенаправляет пользователя на неё.\n\n```ts\nconst url = await getSignedUrl(s3, new GetObjectCommand({ Bucket, Key }), { expiresIn: 300 });\n```\n\n## Защита ключей\n\n- `R2_SECRET_ACCESS_KEY` никогда не должен попадать во фронтенд.\n- Имена файлов генерируйте на сервере, а не из пользовательского ввода.\n- Проверяйте MIME-тип и размер на сервере.\n- Для публичных файлов используйте отдельный `R2_PUBLIC_URL`.\n\n## Вывод\n\nИнтеграция с R2 проста, но безопасность полностью остаётся ответственностью бэкенда.',
    categorySlug: 'cloud',
    tags: ['Cloudflare R2', 'S3', 'Security'],
    readingMinutes: 5,
    featured: false,
    publishedAt: '2025-01-20T09:00:00.000Z',
  },
];

export const defaultPageSeo = [
  { route: '/', title: 'Avazbek — Full-Stack Developer & Product Engineer', description: 'Veb va mobil ilovalar, dasturiy mahsulotlar va texnik maqolalar.' },
  { route: '/about', title: 'Men haqimda — Avazbek', description: 'Tajriba, ta’lim, ko‘nikmalar va ish falsafasi.' },
  { route: '/projects', title: 'Loyihalar — Avazbek', description: 'Tanlangan veb, mobil va ochiq kodli loyihalar.' },
  { route: '/applications', title: 'Ilovalar — Avazbek', description: 'Windows, macOS, Linux, Android va veb uchun dasturiy ilovalar.' },
  { route: '/blog', title: 'Blog — Avazbek', description: 'Dasturlash, arxitektura va ma’lumotlar bazalari haqida maqolalar.' },
  { route: '/contact', title: 'Bog‘lanish — Avazbek', description: 'Loyiha yoki hamkorlik bo‘yicha bog‘laning.' },
];
