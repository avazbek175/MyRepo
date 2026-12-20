import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImageUpload } from './ImageUpload';

const { apiRequestMock } = vi.hoisted(() => ({
  apiRequestMock: vi.fn(async () => ({ id: 'media-1', url: '/api/v1/media/media-1/raw' })),
}));

vi.mock('@/lib/api', () => ({ apiRequest: apiRequestMock }));

beforeEach(() => {
  apiRequestMock.mockClear();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, value: () => null });
});

function selectFile(container: HTMLElement, name = 'photo.png') {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });
  fireEvent.change(input, { target: { files: [file] } });
}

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

describe('ImageUpload crop opt-in', () => {
  it('does not open the crop editor for fields without cropAspect', async () => {
    const { container } = render(<ImageUpload onImagesChange={vi.fn()} />);
    selectFile(container);

    await waitFor(() => expect(apiRequestMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Crop profile image')).not.toBeInTheDocument();
  });

  it('opens the crop editor before uploading when cropAspect is set', async () => {
    const { container } = render(<ImageUpload onImagesChange={vi.fn()} cropAspect={5 / 4} />);
    selectFile(container);

    expect(await screen.findByText('Crop profile image')).toBeInTheDocument();
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('cancelling the crop editor does not upload anything', async () => {
    const { container } = render(<ImageUpload onImagesChange={vi.fn()} cropAspect={5 / 4} />);
    selectFile(container);

    await screen.findByText('Crop profile image');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByText('Crop profile image')).not.toBeInTheDocument());
    expect(apiRequestMock).not.toHaveBeenCalled();
  });
});
