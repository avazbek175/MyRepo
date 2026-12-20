import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import HomePage from './HomePage';
import uz from '@/i18n/locales/uz';

// Empty production CMS: settings singleton exists, but no content blocks,
// translations, projects, skills, experiences or posts have been created yet.
const emptySettings = {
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
  updatedAt: new Date().toISOString(),
};

vi.mock('@/contexts/SiteContext', () => ({
  useSite: () => ({
    settings: emptySettings,
    bootstrap: {
      settings: emptySettings,
      content: {},
      translations: {},
      pageSeo: [],
      navigation: [],
      socialLinks: [],
    },
    pageSeo: [],
    navigation: [],
    socialLinks: [],
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
    theme: 'dark',
    toggleTheme: () => undefined,
    setTheme: () => undefined,
    locale: 'uz',
    changeLocale: () => undefined,
  }),
}));

vi.mock('@/lib/api', () => ({
  publicApi: {
    get: vi.fn(async () => ({
      featuredProjects: [],
      featuredApplications: [],
      skills: [],
      experiences: [],
      latestPosts: [],
      settings: null,
    })),
  },
}));

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('HomePage with empty production CMS content', () => {
  it('renders without crashing when content blocks are missing', () => {
    expect(() => renderHome()).not.toThrow();
  });

  it('falls back to site settings instead of erroring', async () => {
    renderHome();
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(heading.textContent).toContain('Avazbek');
    expect(await screen.findByText(uz['home.projectsEmpty'])).toBeInTheDocument();
  });
});
