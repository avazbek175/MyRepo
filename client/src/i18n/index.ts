import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@portfolio/shared';
import en from './locales/en';
import uz from './locales/uz';
import ru from './locales/ru';

const STORAGE_KEY = 'pv_locale';

export function normalizeLocale(value: string | null | undefined): Locale {
  const lower = (value ?? '').toLowerCase().slice(0, 2);
  return (LOCALES as readonly string[]).includes(lower) ? (lower as Locale) : DEFAULT_LOCALE;
}

export function getStoredLocale(): Locale | null {
  if (typeof window === 'undefined') return null;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored && (LOCALES as readonly string[]).includes(stored) ? (stored as Locale) : null;
}

export function storeLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // storage may be unavailable (private mode); the locale still applies in memory
  }
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      uz: { translation: uz },
      en: { translation: en },
      ru: { translation: ru },
    },
    lng: getStoredLocale() ?? DEFAULT_LOCALE,
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: [...LOCALES],
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    initImmediate: false,
  });
}

/** Applies database-stored translation overrides on top of bundled defaults. */
export function applyTranslationOverrides(overrides: { uz?: Record<string, string>; en?: Record<string, string>; ru?: Record<string, string> }): void {
  for (const locale of LOCALES) {
    const bundle = overrides[locale];
    if (bundle && Object.keys(bundle).length > 0) {
      i18n.addResourceBundle(locale, 'translation', bundle, true, true);
    }
  }
}

export function currentLocale(): Locale {
  return normalizeLocale(i18n.language);
}

export async function setLocale(locale: Locale): Promise<void> {
  storeLocale(locale);
  await i18n.changeLanguage(locale);
}

export { i18n };

/** Typed translator hook: `t('projects.title')`. */
export function useT() {
  const { t, i18n: instance } = useTranslation();
  const locale = normalizeLocale(instance.language);
  const translate = (key: string, options?: Record<string, unknown>): string => t(key, options) as string;
  return { t: translate, locale, i18n: instance };
}
