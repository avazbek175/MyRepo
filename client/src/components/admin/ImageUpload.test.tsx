import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ImageUpload } from './ImageUpload';

describe('ImageUpload reorder', () => {
  it('moves an image left and emits the new order', () => {
    const onChange = vi.fn();
    render(
      <ImageUpload
        value={['/api/v1/media/a/raw', '/api/v1/media/b/raw']}
        onImagesChange={onChange}
        maxFiles={5}
        reorderable
        showRemove={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move image 2 left' }));
    expect(onChange).toHaveBeenCalledWith(['/api/v1/media/b/raw', '/api/v1/media/a/raw']);
  });

  it('moves an image right and emits the new order', () => {
    const onChange = vi.fn();
    render(
      <ImageUpload
        value={['/api/v1/media/a/raw', '/api/v1/media/b/raw']}
        onImagesChange={onChange}
        maxFiles={5}
        reorderable
        showRemove={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move image 1 right' }));
    expect(onChange).toHaveBeenCalledWith(['/api/v1/media/b/raw', '/api/v1/media/a/raw']);
  });
});
