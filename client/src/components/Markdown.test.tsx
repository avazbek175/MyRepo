import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Markdown } from './Markdown';

describe('Markdown', () => {
  it('renders GitHub-flavoured markdown including tables', () => {
    const { container } = render(
      <Markdown content={'## Heading\n\n| Name | Value |\n| ---- | ----- |\n| One  | Two   |\n\n- [x] done'} />,
    );

    expect(screen.getByRole('heading', { name: 'Heading' })).toBeInTheDocument();
    expect(container.querySelector('table')).not.toBeNull();
    expect(container.querySelectorAll('th')).toHaveLength(2);
    expect(container.querySelector('input[type="checkbox"]')).not.toBeNull();
  });

  it('opens external links safely in a new tab', () => {
    render(<Markdown content="[Docs](https://example.com/docs)" />);
    const link = screen.getByRole('link', { name: 'Docs' });
    expect(link).toHaveAttribute('href', 'https://example.com/docs');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('keeps internal links in the same tab', () => {
    render(<Markdown content="[Projects](/projects)" />);
    const link = screen.getByRole('link', { name: 'Projects' });
    expect(link).toHaveAttribute('href', '/projects');
    expect(link).not.toHaveAttribute('target');
  });

  it('does not render embedded raw HTML or scripts', () => {
    const { container } = render(<Markdown content={'Hello <script>window.__xss = true</script> <b>bold</b>'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText(/Hello/)).toBeInTheDocument();
  });

  it('renders image syntax as lazy images', () => {
    render(<Markdown content="![Cover](/api/v1/media/abc/raw)" />);
    const image = screen.getByRole('img', { name: 'Cover' });
    expect(image).toHaveAttribute('src', '/api/v1/media/abc/raw');
    expect(image).toHaveAttribute('loading', 'lazy');
  });
});
