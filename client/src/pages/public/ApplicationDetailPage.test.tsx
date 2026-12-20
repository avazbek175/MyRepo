import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ApplicationDetailPage from './ApplicationDetailPage';
import type { ApplicationDetail } from '@/types/api';

vi.mock('@/contexts/SiteContext', () => ({
  useSite: () => ({
    locale: 'en',
    settings: {
      id: 'singleton',
      siteName: 'Avazbek.dev',
      profileName: 'Avazbek',
      profileTitle: 'Developer',
      email: 'owner@example.com',
      location: '',
      availabilityStatus: 'OPEN_TO_WORK',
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

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ admin: null, can: () => false }),
}));

vi.mock('@/hooks/useSeo', () => ({ useSeo: () => undefined }));

let fixture: ApplicationDetail;

vi.mock('@/lib/api', () => ({
  publicApi: { get: vi.fn(async () => fixture) },
  apiRequest: vi.fn(async () => undefined),
  getAccessToken: () => null,
}));

function makeFixture(overrides: Partial<ApplicationDetail> = {}): ApplicationDetail {
  return {
    id: 'app-1',
    slug: 'demo-app',
    name: 'Demo App',
    nameEn: null,
    nameRu: null,
    shortDescription: 'A demo application.',
    shortDescriptionEn: null,
    shortDescriptionRu: null,
    description: 'A demo application with a longer description.',
    descriptionEn: null,
    descriptionRu: null,
    logoUrl: null,
    promoImageUrl: null,
    screenshots: ['/api/v1/media/one/raw', '/api/v1/media/two/raw', '/api/v1/media/three/raw'],
    installationVideoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    category: null,
    categoryId: null,
    platforms: ['WINDOWS'],
    latestVersion: '1.0.0',
    fileSizeBytes: 512000,
    releaseDate: null,
    changelog: null,
    systemRequirements: null,
    developerName: null,
    developerUrl: null,
    githubUrl: null,
    demoUrl: null,
    featured: false,
    published: true,
    sortOrder: 0,
    publishedAt: null,
    views: 0,
    downloadsCount: 0,
    versions: [],
    downloadSources: [],
    related: [],
    ...overrides,
  } as ApplicationDetail;
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/applications/demo-app']}>
        <Routes>
          <Route path="/applications/:slug" element={<ApplicationDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ApplicationDetailPage media sections', () => {
  it('renders the installation video above the screenshots and keeps screenshot order', async () => {
    fixture = makeFixture();
    renderPage();

    const video = await screen.findByTestId('installation-video');
    const screenshotButtons = await screen.findAllByRole('button', { name: /Open screenshot \d+/ });
    expect(screenshotButtons).toHaveLength(3);

    const screenshotSection = screenshotButtons[0].closest('section');
    expect(screenshotSection).not.toBeNull();
    // DOCUMENT_POSITION_FOLLOWING means the screenshots come after the video.
    expect(video.compareDocumentPosition(screenshotSection as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const sources = screenshotButtons.map((button) => within(button).getByRole('img').getAttribute('src'));
    expect(sources).toEqual(['/api/v1/media/one/raw', '/api/v1/media/two/raw', '/api/v1/media/three/raw']);
  });

  it('hides the video section when no valid YouTube URL is configured', async () => {
    fixture = makeFixture({ installationVideoUrl: null });
    renderPage();

    await screen.findAllByRole('button', { name: /Open screenshot \d+/ });
    expect(screen.queryByTestId('installation-video')).not.toBeInTheDocument();
  });

  it('opens a screenshot in the lightbox', async () => {
    fixture = makeFixture();
    renderPage();

    const [first] = await screen.findAllByRole('button', { name: /Open screenshot \d+/ });
    fireEvent.click(first);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', '/api/v1/media/one/raw');
  });
});
