import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PublicLayout, selectNavItems } from './PublicLayout';
import type { NavigationItem } from '@/types/api';

const { mockSite } = vi.hoisted(() => ({ mockSite: { current: null as any } }));

vi.mock('@/contexts/SiteContext', () => ({ useSite: () => mockSite.current }));
vi.mock('@/lib/api', () => ({
  apiRequest: vi.fn(async () => undefined),
  getAccessToken: () => null,
}));

const settings = {
  id: 'singleton',
  siteName: 'Avazbek.dev',
  siteTagline: 'Full-Stack Developer',
  siteDescription: 'Portfolio',
  profileName: 'Avazbek',
  profileTitle: 'Full-Stack Developer',
  email: 'owner@example.com',
  phone: '',
  location: '',
  availabilityStatus: 'OPEN_TO_WORK',
  availabilityLabel: 'Open to work',
  accentColor: '#C6F24E',
  fontFamily: 'Manrope',
  defaultTheme: 'dark',
  defaultLocale: 'UZ',
  logoUrl: null,
  faviconUrl: null,
  ogImageUrl: null,
  profileImageUrl: null,
  resumeUrl: null,
  seoTitle: null,
  seoDescription: null,
  seoKeywords: null,
  twitterHandle: null,
  copyrightText: '',
  footerText: '',
  updatedAt: new Date().toISOString(),
};

function navItem(overrides: Partial<NavigationItem>): NavigationItem {
  return {
    id: 'id',
    label: 'Label',
    labelEn: null,
    labelRu: null,
    url: '/',
    location: 'HEADER',
    sortOrder: 0,
    isActive: true,
    openInNewTab: false,
    ...overrides,
  } as NavigationItem;
}

function renderLayout(navigation: NavigationItem[], locale: 'uz' | 'en' | 'ru' = 'uz') {
  mockSite.current = {
    settings,
    bootstrap: { settings, content: {}, translations: {}, navigation, pageSeo: [], socialLinks: [] },
    navigation,
    socialLinks: [],
    pageSeo: [],
    locale,
    changeLocale: vi.fn(),
    theme: 'dark',
    toggleTheme: vi.fn(),
    setTheme: vi.fn(),
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
  return render(
    <MemoryRouter>
      <PublicLayout>
        <div>page content</div>
      </PublicLayout>
    </MemoryRouter>,
  );
}

describe('selectNavItems', () => {
  it('keeps active items of the requested location and sorts by sortOrder', () => {
    const items = [
      navItem({ id: 'a', label: 'Blog', location: 'HEADER', sortOrder: 2 }),
      navItem({ id: 'b', label: 'Projects', location: 'HEADER', sortOrder: 1 }),
      navItem({ id: 'c', label: 'Hidden', location: 'HEADER', isActive: false }),
      navItem({ id: 'd', label: 'Footer', location: 'FOOTER' }),
    ];
    expect(selectNavItems(items, 'HEADER').map((item) => item.label)).toEqual(['Projects', 'Blog']);
    expect(selectNavItems(items, 'FOOTER').map((item) => item.label)).toEqual(['Footer']);
  });

  it('returns an empty list when the database has no navigation records', () => {
    expect(selectNavItems([], 'HEADER')).toEqual([]);
  });
});

describe('PublicLayout navbar', () => {
  it('renders active header links in order and hides inactive ones', () => {
    renderLayout([
      navItem({ id: '1', label: 'Blog', url: '/blog', sortOrder: 2 }),
      navItem({ id: '2', label: 'Loyihalar', url: '/projects', sortOrder: 1 }),
      navItem({ id: '3', label: 'Yashirin', url: '/hidden', sortOrder: 3, isActive: false }),
      navItem({ id: '4', label: 'Footer link', url: '/privacy', location: 'FOOTER' }),
    ]);

    const headerNav = screen.getByRole('navigation', { name: 'Asosiy' });
    const labels = within(headerNav).getAllByRole('link').map((link) => link.textContent);
    expect(labels).toEqual(['Loyihalar', 'Blog']);
    expect(screen.queryByText('Yashirin')).not.toBeInTheDocument();
    expect(screen.getByText('Footer link')).toBeInTheDocument();
  });

  it('keeps the header usable when navigation is empty', () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    renderLayout([]);

    expect(screen.queryByRole('navigation', { name: 'Asosiy' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /home/i }).length).toBeGreaterThan(0);
    expect(screen.getByText('page content')).toBeInTheDocument();
  });

  it('uses the localized label for the active locale', () => {
    renderLayout(
      [navItem({ id: '1', label: 'Loyihalar', labelEn: 'Projects', labelRu: 'Проекты', url: '/projects' })],
      'en',
    );
    expect(screen.getByRole('link', { name: 'Projects' })).toBeInTheDocument();
  });
});

describe('PublicLayout mobile menu', () => {
  const items = [navItem({ id: '1', label: 'Loyihalar', url: '/projects' })];

  async function openMenu() {
    fireEvent.click(screen.getByRole('button', { name: 'Menyu' }));
    return screen.findByRole('dialog', { name: 'Menyu' });
  }

  it('stays open after the hamburger is pressed', async () => {
    renderLayout(items);
    expect(await openMenu()).toBeInTheDocument();
  });

  it('closes with the Escape key', async () => {
    renderLayout(items);
    await openMenu();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menyu' })).not.toBeInTheDocument());
  });

  it('closes when a navigation link is selected', async () => {
    renderLayout(items);
    const dialog = await openMenu();
    fireEvent.click(within(dialog).getByRole('link', { name: /Loyihalar/ }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menyu' })).not.toBeInTheDocument());
  });

  it('closes when the backdrop is clicked', async () => {
    renderLayout(items);
    const dialog = await openMenu();
    fireEvent.click(dialog.parentElement as HTMLElement);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menyu' })).not.toBeInTheDocument());
  });
});
