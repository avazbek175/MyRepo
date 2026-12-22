import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import CommandsPage from './CommandsPage';
import uz from '@/i18n/locales/uz';

const { mockState } = vi.hoisted(() => ({
  mockState: {
    locale: 'en' as 'uz' | 'en' | 'ru',
    commands: [] as Record<string, unknown>[],
    categories: [] as Record<string, unknown>[],
  },
}));

vi.mock('@/contexts/SiteContext', () => ({
  useSite: () => ({
    locale: mockState.locale,
    settings: {
      id: 'singleton',
      siteName: 'Avazbek.dev',
      profileName: 'Avazbek',
      profileTitle: 'Developer',
      siteDescription: 'Portfolio',
      availabilityLabel: '',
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
    },
    bootstrap: { settings: null, content: {}, translations: {}, pageSeo: [], navigation: [], socialLinks: [] },
    pageSeo: [],
    navigation: [],
    socialLinks: [],
    theme: 'dark',
    changeLocale: () => undefined,
    toggleTheme: () => undefined,
    setTheme: () => undefined,
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
}));

vi.mock('@/hooks/useSeo', () => ({ useSeo: () => undefined }));

vi.mock('@/lib/api', () => ({
  publicApi: {
    get: vi.fn(async (path: string) => {
      if (path.startsWith('/command-categories')) return { items: mockState.categories };
      return { items: mockState.commands, pagination: { page: 1, limit: 24, total: mockState.commands.length, totalPages: 1 } };
    }),
  },
}));

const category = {
  id: 'cat-1',
  slug: 'git',
  name: 'Git',
  nameEn: 'Git',
  nameRu: 'Git',
  description: null,
  icon: null,
  sortOrder: 1,
  commandCount: 1,
};

const command = {
  id: 'cmd-1',
  slug: 'git-status',
  title: 'Git holati',
  titleEn: 'Git status',
  titleRu: 'Статус Git',
  description: 'Repo holatini ko‘rsatadi.',
  descriptionEn: 'Shows the repository status.',
  descriptionRu: 'Показывает состояние репозитория.',
  command: 'git status',
  instructions: null,
  instructionsEn: null,
  instructionsRu: null,
  prerequisites: null,
  prerequisitesEn: null,
  prerequisitesRu: null,
  warning: null,
  warningEn: null,
  warningRu: null,
  tutorialVideoUrl: null,
  tags: ['git'],
  seoTitle: null,
  seoDescription: null,
  featured: false,
  sortOrder: 0,
  publishedAt: null,
  category,
};

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CommandsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockState.locale = 'en';
  mockState.commands = [command];
  mockState.categories = [category];
});

describe('CommandsPage', () => {
  it('renders command cards and category filters', async () => {
    renderPage();
    expect(await screen.findByText('Git status')).toBeInTheDocument();
    expect(screen.getByText('git status')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Git/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nusxalash' })).toBeInTheDocument();
  });

  it('uses the active locale for CMS-authored fields', async () => {
    mockState.locale = 'ru';
    renderPage();
    expect(await screen.findByText('Статус Git')).toBeInTheDocument();
    expect(screen.getByText('Показывает состояние репозитория.')).toBeInTheDocument();
  });

  it('shows the empty state when no commands exist', async () => {
    mockState.commands = [];
    renderPage();
    expect(await screen.findByText(uz['commands.emptyTitle'])).toBeInTheDocument();
  });
});
