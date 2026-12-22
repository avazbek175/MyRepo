import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import BlogPage from './BlogPage';
import type { BlogPost } from '@/types/api';

class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
Object.defineProperty(globalThis, 'IntersectionObserver', { writable: true, value: IntersectionObserverStub });
Object.defineProperty(window, 'IntersectionObserver', { writable: true, value: IntersectionObserverStub });

const { mockState } = vi.hoisted(() => ({
  mockState: { posts: [] as Record<string, unknown>[] },
}));

vi.mock('@/contexts/SiteContext', () => ({
  useSite: () => ({
    locale: 'uz',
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
      if (path === '/categories') return { items: [] };
      return {
        items: mockState.posts,
        pagination: { page: 1, limit: 9, total: mockState.posts.length, totalPages: 1 },
      };
    }),
  },
}));

function makePost(index: number): Record<string, unknown> {
  return {
    id: `post-${index}`,
    slug: `post-${index}`,
    title: `Maqola ${index}`,
    titleEn: `Post ${index}`,
    titleRu: `Статья ${index}`,
    excerpt: 'Qisqa tavsif',
    excerptEn: 'Excerpt',
    excerptRu: 'Описание',
    content: 'matn matn matn',
    coverImageUrl: null,
    category: null,
    readingMinutes: 1,
    views: 0,
    publishedAt: null,
  } satisfies Partial<BlogPost>;
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <BlogPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockState.posts = [makePost(1)];
});

describe('BlogPage listing layout', () => {
  it('centers a single article instead of leaving the right side empty', async () => {
    renderPage();
    const article = await screen.findByRole('article');
    const grid = article.parentElement as HTMLElement;
    expect(grid.className).toContain('mx-auto');
    expect(grid.className).toContain('max-w-md');
    expect(grid.className).not.toContain('lg:grid-cols-3');
    // A lone article keeps the simple vertical card (no two-column featured split).
    expect((article.querySelector('a') as HTMLElement).className).not.toContain('md:grid-cols-2');
  });

  it('uses the full responsive grid and features the first article when there are several', async () => {
    mockState.posts = [makePost(1), makePost(2), makePost(3)];
    renderPage();
    const articles = await screen.findAllByRole('article');
    const grid = articles[0].parentElement as HTMLElement;
    expect(grid.className).toContain('lg:grid-cols-3');
    expect(grid.className).not.toContain('mx-auto');
    expect((articles[0].querySelector('a') as HTMLElement).className).toContain('md:grid-cols-2');
  });
});
