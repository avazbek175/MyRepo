import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Github,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  Menu,
  Moon,
  Send,
  Sun,
  Twitter,
  Youtube,
  X,
  type LucideIcon,
} from 'lucide-react';
import { LOCALE_LABELS, LOCALES, type Locale } from '@portfolio/shared';
import { useSite } from '@/contexts/SiteContext';
import { useT } from '@/i18n';
import { apiRequest, getAccessToken } from '@/lib/api';
import { cn, pickField, replaceYear } from '@/lib/utils';
import { ErrorState, PageLoader } from '@/components/ui';
import type { NavigationItem, SocialLink } from '@/types/api';

const SOCIAL_ICONS: Record<string, LucideIcon> = {
  github: Github,
  linkedin: Linkedin,
  twitter: Twitter,
  telegram: Send,
  instagram: Instagram,
  youtube: Youtube,
  dribbble: Globe,
  globe: Globe,
  mail: Mail,
  link: Globe,
};

export function SocialIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = SOCIAL_ICONS[icon] ?? Globe;
  return <Icon className={className} aria-hidden="true" />;
}

/** Pure selector used by the header/footer navs (also covered by tests). */
export function selectNavItems(items: NavigationItem[], location: 'HEADER' | 'FOOTER'): NavigationItem[] {
  return items
    .filter((item) => item.location === location && item.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function useNavItems(location: 'HEADER' | 'FOOTER'): NavigationItem[] {
  const { navigation } = useSite();
  return selectNavItems(navigation, location);
}

function Brand({ siteName }: { siteName: string }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5" aria-label={`${siteName} — home`}>
      <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-[10px] bg-accent text-accent-ink shadow-[0_0_28px_-6px_rgb(var(--c-accent)/0.6)]">
        <svg viewBox="0 0 32 32" className="h-[18px] w-[18px]" fill="none" aria-hidden="true">
          <path d="M5 26 L16 5 L27 26 H22.2 L16 14.4 L9.8 26 Z" fill="currentColor" />
          <rect x="13" y="21" width="6" height="2.4" fill="currentColor" />
        </svg>
      </span>
      <span className="font-display text-[17px] font-semibold tracking-tight text-ink">
        {siteName.replace(/\.dev$/i, '')}
        <span className="text-accent">{/\.dev$/i.test(siteName) ? '.dev' : ''}</span>
      </span>
    </Link>
  );
}

function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, changeLocale } = useSite();
  const { t } = useT();
  return (
    <div
      className={cn('inline-flex items-center rounded-full border border-line/12 bg-line/[0.03] p-0.5', compact && 'w-full justify-between')}
      role="group"
      aria-label={t('nav.language')}
    >
      {LOCALES.map((code: Locale) => (
        <button
          key={code}
          type="button"
          onClick={() => changeLocale(code)}
          aria-pressed={locale === code}
          title={LOCALE_LABELS[code]}
          className={cn(
            'rounded-full px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] transition-colors',
            locale === code ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
          )}
        >
          {code}
        </button>
      ))}
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useSite();
  const { t } = useT();
  return (
    <button
      type="button"
      className="icon-btn h-9 w-9"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? t('nav.theme.toLight') : t('nav.theme.toDark')}
      title={theme === 'dark' ? t('nav.theme.toLight') : t('nav.theme.toDark')}
    >
      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

function isExternal(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith('mailto:') || url.startsWith('tel:');
}

function DesktopNav() {
  const items = useNavItems('HEADER');
  const { locale } = useSite();
  const { t } = useT();
  if (items.length === 0) return null;
  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label={t('nav.primary')}>
      {items.map((item) => {
        const label = pickField(item, 'label', locale);
        if (isExternal(item.url)) {
          return (
            <a
              key={item.id}
              href={item.url}
              target={item.openInNewTab ? '_blank' : undefined}
              rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
              className="rounded-full px-3.5 py-2 text-[13.5px] font-medium text-muted transition-colors hover:text-ink"
            >
              {label}
            </a>
          );
        }
        return (
          <NavLink
            key={item.id}
            to={item.url}
            end={item.url === '/'}
            className={({ isActive }) =>
              cn(
                'relative rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors',
                isActive ? 'text-ink' : 'text-muted hover:text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                {label}
                {isActive ? (
                  <motion.span
                    layoutId="nav-active-dot"
                    className="absolute -bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent"
                  />
                ) : null}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

function MobileMenu({ open, onClose, onOpenContact }: { open: boolean; onClose: () => void; onOpenContact: () => void }) {
  const items = useNavItems('HEADER');
  const { locale, settings } = useSite();
  const { t } = useT();
  const location = useLocation();

  useEffect(() => {
    onClose();
  }, [location.pathname, onClose]);

  // Escape closes the menu.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Lock background scrolling while the menu is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm lg:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="absolute inset-x-0 top-0 rounded-b-3xl border-b border-line/10 bg-surface px-5 pb-7 pt-5 shadow-panel"
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.menu')}
          >
            <div className="flex items-center justify-between">
              <Brand siteName={settings?.siteName ?? 'Portfolio'} />
              <button type="button" className="icon-btn" onClick={onClose} aria-label={t('nav.close')}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="mt-7 flex flex-col gap-1" aria-label={t('nav.mobile')}>
              {items.map((item, index) => {
                const label = pickField(item, 'label', locale);
                const baseClass =
                  'flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-[22px] font-semibold tracking-tight transition-colors';
                if (isExternal(item.url)) {
                  return (
                    <a
                      key={item.id}
                      href={item.url}
                      target={item.openInNewTab ? '_blank' : undefined}
                      rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                      onClick={onClose}
                      className={cn(baseClass, 'text-muted hover:bg-line/[0.04] hover:text-ink')}
                    >
                      {label}
                      <ArrowUpRight className="h-4 w-4 text-accent" />
                    </a>
                  );
                }
                return (
                  <NavLink
                    key={item.id}
                    to={item.url}
                    end={item.url === '/'}
                    onClick={onClose}
                    style={{ transitionDelay: `${index * 25}ms` }}
                    className={({ isActive }) =>
                      cn(baseClass, isActive ? 'bg-accent/10 text-ink' : 'text-muted hover:bg-line/[0.04] hover:text-ink')
                    }
                  >
                    {label}
                    <span className="font-mono text-[10px] tracking-[0.2em] text-muted">0{index + 1}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line/[0.08] pt-5">
              <LanguageSwitcher />
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  onClose();
                  onOpenContact();
                }}
              >
                {t('nav.contact')} <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Footer() {
  const { settings, socialLinks, locale } = useSite();
  const { t } = useT();
  const items = useNavItems('FOOTER');
  return (
    <footer className="relative mt-24 border-t border-line/[0.08]">
      <div className="container-x py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Brand siteName={settings?.siteName ?? 'Portfolio'} />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{settings?.siteDescription}</p>
            {socialLinks.filter((s) => s.isActive).length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {socialLinks
                  .filter((s) => s.isActive)
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((social: SocialLink) => (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer me"
                      aria-label={social.label}
                      title={social.label}
                      className="icon-btn h-9 w-9"
                    >
                      <SocialIcon icon={social.icon} className="h-4 w-4" />
                    </a>
                  ))}
              </div>
            ) : null}
          </div>
          <div>
            {items.length > 0 ? (
              <>
                <p className="eyebrow">{t('footer.explore')}</p>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {items.map((item) => (
                    <li key={item.id}>
                      {isExternal(item.url) ? (
                        <a href={item.url} className="text-muted transition-colors hover:text-ink" target={item.openInNewTab ? '_blank' : undefined} rel="noopener noreferrer">
                          {pickField(item, 'label', locale)}
                        </a>
                      ) : (
                        <Link to={item.url} className="text-muted transition-colors hover:text-ink">
                          {pickField(item, 'label', locale)}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
          <div>
            <p className="eyebrow">{t('footer.contact')}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              {settings?.email ? (
                <li>
                  <a href={`mailto:${settings.email}`} className="transition-colors hover:text-ink">
                    {settings.email}
                  </a>
                </li>
              ) : null}
              {settings?.phone ? <li>{settings.phone}</li> : null}
              {settings?.location ? <li>{settings.location}</li> : null}
              <li className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-xs">
                <Link to="/privacy" className="transition-colors hover:text-ink">
                  {t('legal.privacy')}
                </Link>
                <Link to="/terms" className="transition-colors hover:text-ink">
                  {t('legal.terms')}
                </Link>
                <Link to="/admin" className="font-mono uppercase tracking-[0.14em] transition-colors hover:text-ink">
                  {t('common.admin')}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-2 border-t border-line/[0.08] pt-6 font-mono text-[11px] uppercase tracking-[0.16em] text-muted sm:flex-row">
          <span>{replaceYear(settings?.copyrightText ?? '© {year}')}</span>
          <span>{replaceYear(settings?.footerText ?? '')}</span>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const { settings, isLoading, isError, error, refetch, locale } = useSite();
  const { t } = useT();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const [scrolled, setScrolled] = useState(false);
  const lastTracked = useRef<string>('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  // Anonymous page view tracking. Query strings/hashes never leave the browser.
  useEffect(() => {
    if (!settings || location.pathname.startsWith('/admin')) return;
    const key = `${location.pathname}|${locale}`;
    if (lastTracked.current === key) return;
    lastTracked.current = key;
    const timer = window.setTimeout(() => {
      void apiRequest('/public/analytics/pageview', {
        method: 'POST',
        auth: Boolean(getAccessToken()),
        keepalive: true,
        body: { path: location.pathname, title: document.title, locale },
      }).catch(() => undefined);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [location.pathname, locale, settings]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <PageLoader label={t('common.loadingPortfolio')} />
      </div>
    );
  }

  if (isError || !settings) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <ErrorState
          title={t('error.title')}
          message={error instanceof Error ? error.message : t('error.text')}
          onRetry={refetch}
          className="w-full max-w-lg"
        />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        {t('a11y.skipToContent')}
      </a>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-all duration-300',
          scrolled ? 'border-b border-line/[0.08] bg-bg/80 backdrop-blur-xl' : 'border-b border-transparent bg-transparent',
        )}
      >
        <div className="container-x flex h-[72px] items-center justify-between gap-4">
          <Brand siteName={settings.siteName} />
          <DesktopNav />
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <ThemeToggle />
            {settings.email ? (
              <a href={`mailto:${settings.email}`} className="btn-primary btn-sm hidden md:inline-flex">
                {t('nav.contact')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ) : null}
            <button
              type="button"
              className="icon-btn h-9 w-9 lg:hidden"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={t('nav.menu')}
              aria-expanded={menuOpen}
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>
      <MobileMenu
        open={menuOpen}
        onClose={closeMenu}
        onOpenContact={() => {
          if (settings.email) window.location.href = `mailto:${settings.email}`;
        }}
      />
      <main id="main" className="flex-1 pt-[72px]">
        {children}
      </main>
      <Footer />
    </div>
  );
}
