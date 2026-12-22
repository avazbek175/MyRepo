import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CommandCodeBlock } from './CommandCodeBlock';

const writeText = vi.fn(async () => undefined);

beforeEach(() => {
  writeText.mockClear();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

describe('CommandCodeBlock', () => {
  it('copies the exact multi-line command and shows a copied confirmation', async () => {
    render(<CommandCodeBlock code={'npm install\nnpm run dev'} />);

    const code = screen.getByText(/npm install/);
    expect(code.tagName).toBe('CODE');
    expect(code.textContent).toBe('npm install\nnpm run dev');

    fireEvent.click(screen.getByRole('button', { name: 'Nusxalash' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('npm install\nnpm run dev'));
    expect(await screen.findByText('Nusxalandi')).toBeInTheDocument();
  });

  it('renders command text as text, never as HTML', () => {
    render(<CommandCodeBlock code={'<script>alert(1)</script>'} />);
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();
  });
});
