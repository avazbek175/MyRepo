import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LOCALES, type Locale } from '@portfolio/shared';
import { publicApi } from '@/lib/api';
import { applyTranslationOverrides, getStoredLocale, normalizeLocale, setLocale, storeLocale } from '@/i18n';
import { hexToRgbTriplet } from '@/lib/utils';
import type { Bootstrap, PageSeo, SiteSettings, SocialLink, NavigationItem } from '@/types/api';

type Theme = 'dark' | 'light';

interface SiteContextValue {
  bootstrap: Bootstrap | undefined;
  settings: SiteSettings | undefined;
  pageSeo: PageSeo[];
  navigation: NavigationItem[];
  socialLinks: SocialLink[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  locale: Locale;
  changeLocale: (locale: Locale) => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);

const THEME_KEY = 'pv_theme';

function readStoredTheme(): Theme | null {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

interface BootstrapResponse extends Bootstrap {}

interface TranslationsResponse {
  translations: { uz?: Record<string, string>; en?: Record<string, string>; ru?: Record<string, string> };
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readStoredTheme() ?? 'dark');
  const [locale, setLocaleState] = useState<Locale>(() => getStoredLocale() ?? 'uz');
  const appliedLocaleRef = useRef<Locale | null>(null);

  const bootstrapQuery = useQuery({
    queryKey: ['bootstrap'],
    queryFn: async () => {
      const [bootstrap, translations] = await Promise.all([
        publicApi.get<BootstrapResponse>('/bootstrap'),
        publicApi.get<TranslationsResponse>('/translations').catch(() => ({ translations: {} })),
      ]);
      return {
        ...bootstrap,
        translations: translations.translations ?? {},
      };
    },
    staleTime: 60_000,
    retry: 1,
  });

  const bootstrap = bootstrapQuery.data;
  const settings = bootstrap?.settings;

  // Apply database translation overrides whenever bootstrap (re)loads.
  useEffect(() => {
    if (bootstrap?.translations) applyTranslationOverrides(bootstrap.translations);
  }, [bootstrap?.translations]);

  // First visit: follow the default locale configured in site settings.
  useEffect(() => {
    if (!settings) return;
    const stored = getStoredLocale();
    if (!stored) {
      const next = normalizeLocale(settings.defaultLocale);
      setLocaleState(next);
      void setLocale(next);
      appliedLocaleRef.current = next;
    } else if (appliedLocaleRef.current === null) {
      appliedLocaleRef.current = stored;
    }
  }, [settings]);

  // First visit: follow the default theme configured in site settings.
  useEffect(() => {
    if (!settings) return;
    if (!readStoredTheme()) {
      const next: Theme = settings.defaultTheme === 'light' ? 'light' : 'dark';
      setThemeState(next);
    }
  }, [settings]);

  // Theme → DOM + persisted preference.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Accent colour, font family, favicon and language metadata from settings.
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    const triplet = hexToRgbTriplet(settings.accentColor) ?? '198 242 78';
    root.style.setProperty('--c-accent', triplet);
    root.style.setProperty('--font-display', `'${settings.fontFamily} Variable', '${settings.fontFamily}', ui-sans-serif, system-ui, sans-serif`);
    root.style.setProperty('--font-sans', `'${settings.fontFamily} Variable', '${settings.fontFamily}', ui-sans-serif, system-ui, sans-serif`);
    if (settings.logoUrl) {
      const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (link && settings.faviconUrl) link.href = settings.faviconUrl;
    } else if (settings.faviconUrl) {
      const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (link) link.href = settings.faviconUrl;
    }
  }, [settings]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);

  const changeLocale = useCallback((next: Locale) => {
    const safe = (LOCALES as readonly string[]).includes(next) ? next : 'uz';
    setLocaleState(safe);
    storeLocale(safe);
    appliedLocaleRef.current = safe;
    void setLocale(safe);
  }, []);

  const { isLoading, isError, error, refetch: refetchBootstrap } = bootstrapQuery;
  const refetch = useCallback(() => {
    void refetchBootstrap();
  }, [refetchBootstrap]);

  const value = useMemo<SiteContextValue>(
    () => ({
      bootstrap,
      settings,
      pageSeo: bootstrap?.pageSeo ?? [],
      navigation: bootstrap?.navigation ?? [],
      socialLinks: bootstrap?.socialLinks ?? [],
      isLoading,
      isError,
      error,
      refetch,
      theme,
      toggleTheme,
      setTheme,
      locale,
      changeLocale,
    }),
    [
      bootstrap,
      settings,
      isLoading,
      isError,
      error,
      refetch,
      theme,
      toggleTheme,
      setTheme,
      locale,
      changeLocale,
    ],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside SiteProvider');
  return ctx;
}

/** Convenience hook for pages rendered inside the public layout (bootstrap is loaded). */
export function useSiteContent() {
  const { settings, bootstrap, locale } = useSite();
  if (!bootstrap || !settings) throw new Error('Site bootstrap is not ready');
  return { settings, content: bootstrap.content, locale, site: bootstrap };
}
