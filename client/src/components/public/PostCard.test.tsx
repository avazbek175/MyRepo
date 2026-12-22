import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PostCard } from './cards';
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

vi.mock('@/contexts/SiteContext', () => ({
  useSite: () => ({ locale: 'uz', settings: null }),
}));

const post = {
  id: 'post-1',
  slug: 'test-post',
  title: 'Test maqolasi',
  titleEn: 'Test post',
  titleRu: 'Тестовая статья',
  excerpt: 'Qisqa tavsif',
  excerptEn: 'Short excerpt',
  excerptRu: 'Краткое описание',
  content: 'Bir ikki uch to‘rt besh',
  coverImageUrl: '/api/v1/media/cover/raw',
  category: null,
  readingMinutes: 2,
  views: 10,
  publishedAt: '2026-01-01T00:00:00.000Z',
} as unknown as BlogPost;

function renderCard(featured: boolean) {
  const result = render(
    <MemoryRouter>
      <PostCard post={post} featured={featured} />
    </MemoryRouter>,
  );
  const article = result.container.querySelector('article') as HTMLElement;
  const link = result.container.querySelector('a') as HTMLElement;
  return { article, link };
}

describe('PostCard', () => {
  it('renders a full-width cover image with a fixed aspect ratio', () => {
    renderCard(false);
    const image = screen.getByRole('img');
    expect(image.className).toContain('w-full');
    expect(image.className).toContain('object-cover');
    expect(image.parentElement?.className).toContain('aspect-[16/9]');
  });

  it('applies the featured two-column layout to the link, not the card wrapper', () => {
    const { article, link } = renderCard(true);
    expect(link.className).toContain('md:grid-cols-2');
    expect(article.className).not.toContain('grid-cols-2');
  });

  it('keeps a normal vertical card when not featured', () => {
    const { link } = renderCard(false);
    expect(link.className).not.toContain('md:grid-cols-2');
  });
});
