import { useCallback, useId, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, GripVertical, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { ImageCropDialog } from './ImageCropDialog';

const DEFAULT_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif';

export interface ImageUploadProps {
  /** Accepted file types (MIME types, extensions or wildcards such as image/*) */
  accept?: string;
  /** Maximum file size in bytes */
  maxSize?: number;
  /** Maximum number of files (1 for a single image, >1 for a gallery) */
  maxFiles?: number;
  /** Controlled value: a single URL, newline separated URLs, or an array of URLs */
  value?: string | string[];
  /** Called with the full list of image URLs after upload or removal */
  onImagesChange: (images: string[]) => void;
  /** Placeholder text shown when no image is selected */
  placeholder?: string;
  /** Additional attributes forwarded to the underlying file input */
  fieldProps?: React.InputHTMLAttributes<HTMLInputElement>;
  /** Whether to show remove buttons */
  showRemove?: boolean;
  /** Accessible label for remove buttons */
  removeLabel?: string;
  /** Optional media folder recorded by the backend */
  folder?: string;
  /** Allow reordering the selected images (drag and drop + move buttons). */
  reorderable?: boolean;
  /** Opt-in crop editor with this width/height ratio, opened after file selection. */
  cropAspect?: number;
}

interface UploadedMedia {
  id: string;
  url: string;
}

function normalizeImages(value?: string | string[]): string[] {
  if (!value) return [];
  const raw = Array.isArray(value) ? value : value.split('\n');
  return raw.map((item) => item.trim()).filter(Boolean);
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

function isAcceptedType(file: File, accept: string): boolean {
  const rules = accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (rules.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
    return type !== '' && type === rule;
  });
}

/**
 * Reusable image upload component supporting:
 * - Native file picker and drag-and-drop
 * - Single or multiple images
 * - Client-side type/size validation
 * - Authenticated multipart upload to POST /api/v1/admin/media
 * - Preview, replace and remove
 */
export function ImageUpload({
  accept = DEFAULT_ACCEPT,
  maxSize = 10 * 1024 * 1024,
  maxFiles = 1,
  value,
  onImagesChange,
  placeholder = 'Upload image',
  fieldProps,
  showRemove = true,
  removeLabel = 'Remove image',
  folder,
  reorderable = false,
  cropAspect,
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const controlledImages = normalizeImages(value);
  const controlledKey = JSON.stringify(controlledImages);

  const [images, setImages] = useState<string[]>(controlledImages);
  const [lastControlledKey, setLastControlledKey] = useState(controlledKey);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const cropResolver = useRef<((file: File | null) => void) | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep local previews in sync when the parent form value changes (e.g. reset / edit load).
  if (controlledKey !== lastControlledKey) {
    setLastControlledKey(controlledKey);
    setImages(controlledImages);
  }

  const commit = useCallback(
    (next: string[]) => {
      setImages(next);
      onImagesChange(next);
    },
    [onImagesChange],
  );

  const openPicker = useCallback(
    (replaceIndex: number | null = null) => {
      if (uploading) return;
      setError(null);
      setReplacingIndex(replaceIndex);
      inputRef.current?.click();
    },
    [uploading],
  );

  /** Opens the crop editor and resolves with the cropped file (or null on cancel). */
  const cropSelected = useCallback(
    (file: File) =>
      new Promise<File | null>((resolve) => {
        cropResolver.current = resolve;
        setCropFile(file);
      }),
    [],
  );

  function finishCrop(blob: Blob | null) {
    const resolve = cropResolver.current;
    const source = cropFile;
    cropResolver.current = null;
    setCropFile(null);
    if (!resolve) return;
    if (!blob || !source) {
      resolve(null);
      return;
    }
    const baseName = source.name.replace(/\.[^.]+$/, '') || 'image';
    resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }));
  }

  const uploadFiles = useCallback(
    async (selected: File[]) => {
      const files = selected.slice(0, maxFiles);
      if (files.length === 0) return;

      const valid: File[] = [];
      for (const file of files) {
        if (!isAcceptedType(file, accept)) {
          const message = `Unsupported file type: ${file.type || file.name}`;
          setError(message);
          toast.error(message);
          continue;
        }
        if (file.size > maxSize) {
          const message = `File too large: ${formatBytes(file.size)}. Maximum is ${formatBytes(maxSize)}.`;
          setError(message);
          toast.error(message);
          continue;
        }
        valid.push(file);
      }
      if (valid.length === 0) return;

      // Opt-in crop step (only for fields that pass cropAspect).
      const prepared: File[] = [];
      for (const file of valid) {
        if (!cropAspect) {
          prepared.push(file);
          continue;
        }
        const cropped = await cropSelected(file);
        if (cropped) prepared.push(cropped);
      }
      if (prepared.length === 0) return;

      setUploading(true);
      setError(null);
      try {
        const uploaded: string[] = [];
        for (const file of prepared) {
          const formData = new FormData();
          formData.append('file', file);
          if (fieldProps?.alt) formData.append('altText', fieldProps.alt);
          if (folder) formData.append('folder', folder);

          // apiRequest prefixes the shared API_PREFIX (/api/v1), attaches the
          // Bearer access token (auth: true) and lets the browser set the
          // multipart boundary automatically.
          const media = await apiRequest<UploadedMedia>('/admin/media', {
            method: 'POST',
            formData,
            auth: true,
          });
          if (!media?.url) throw new Error('The server did not return a media URL');
          uploaded.push(media.url);
        }

        if (uploaded.length > 0) {
          if (replacingIndex !== null && images[replacingIndex] !== undefined) {
            const next = [...images];
            next[replacingIndex] = uploaded[0];
            commit(next.slice(0, maxFiles));
            toast.success('Image replaced');
          } else {
            const next = maxFiles === 1 ? uploaded.slice(0, 1) : [...images, ...uploaded].slice(0, maxFiles);
            commit(next);
            toast.success(uploaded.length > 1 ? `${uploaded.length} images uploaded` : 'Image uploaded');
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Upload failed';
        setError(message);
        toast.error(message);
      } finally {
        setUploading(false);
        setReplacingIndex(null);
      }
    },
    [accept, commit, cropAspect, cropSelected, fieldProps?.alt, folder, images, maxFiles, maxSize, replacingIndex],
  );

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const selected = Array.from(event.target.files ?? []);
      // Reset so selecting the same file again still fires a change event.
      event.target.value = '';
      if (selected.length > 0) void uploadFiles(selected);
    },
    [uploadFiles],
  );

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setDragActive(false);
      if (uploading) return;
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length > 0) void uploadFiles(files);
    },
    [uploadFiles, uploading],
  );

  const handleDragOver = useCallback((event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragEnter = useCallback((event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
  }, []);

  const removeAt = useCallback(
    (index: number) => {
      commit(images.filter((_, i) => i !== index));
    },
    [commit, images],
  );

  const moveImage = useCallback(
    (from: number, to: number) => {
      if (from === to || to < 0 || to >= images.length) return;
      const next = [...images];
      const [moved] = next.splice(from, 1);
      if (moved === undefined) return;
      next.splice(to, 0, moved);
      commit(next);
    },
    [commit, images],
  );

  return (
    <div className="space-y-2">
      <input
        {...fieldProps}
        id={fieldProps?.id ?? inputId}
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={maxFiles > 1}
        onChange={handleInputChange}
        className="sr-only"
        tabIndex={-1}
      />

      {images.length > 0 ? (
        <div className="space-y-2">
          <div className={cn('grid gap-2', images.length > 1 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1')}>
            {images.map((src, index) => (
              <div
                key={`${src}-${index}`}
                draggable={reorderable && !uploading}
                onDragStart={() => setDragIndex(index)}
                onDragOver={(event) => {
                  if (reorderable) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (!reorderable || dragIndex === null) return;
                  event.preventDefault();
                  moveImage(dragIndex, index);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={cn(
                  'group relative overflow-hidden rounded-xl border border-line/10 bg-line/[0.02]',
                  reorderable && !uploading && 'cursor-grab active:cursor-grabbing',
                  dragIndex === index && 'ring-2 ring-accent',
                )}
              >
                <img
                  src={src}
                  alt={fieldProps?.alt ?? ''}
                  className={cn('w-full object-cover', images.length > 1 ? 'h-24' : 'h-40')}
                />
                {maxFiles > 1 ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      openPicker(index);
                    }}
                    className="absolute left-1.5 top-1.5 rounded-full bg-black/60 p-1.5 text-white transition-colors hover:bg-accent hover:text-accent-ink"
                    title="Replace image"
                    aria-label={`Replace image ${index + 1}`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                {showRemove ? (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      removeAt(index);
                    }}
                    className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1.5 text-white transition-colors hover:bg-danger"
                    title={removeLabel}
                    aria-label={removeLabel}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                {reorderable && images.length > 1 ? (
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 p-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => moveImage(index, index - 1)}
                      disabled={index === 0}
                      className="rounded p-0.5 text-white disabled:opacity-30"
                      aria-label={`Move image ${index + 1} left`}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <GripVertical className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => moveImage(index, index + 1)}
                      disabled={index === images.length - 1}
                      className="rounded p-0.5 text-white disabled:opacity-30"
                      aria-label={`Move image ${index + 1} right`}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => openPicker()}
            disabled={uploading}
            className="btn-secondary btn-sm w-full justify-center"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {uploading ? 'Uploading…' : maxFiles > 1 ? 'Add / replace images' : 'Replace image'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => openPicker()}
          onDragOver={handleDragOver}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          disabled={uploading}
          aria-label={placeholder}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line/20 bg-line/[0.02] px-4 py-8 text-center transition-colors',
            'hover:border-accent/40 hover:bg-accent/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
            dragActive && 'border-accent bg-accent/10',
            uploading && 'cursor-wait opacity-70',
          )}
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
          ) : (
            <Upload className={cn('h-5 w-5', dragActive ? 'text-accent' : 'text-muted')} />
          )}
          <span className="text-xs font-medium text-ink">
            {uploading ? 'Uploading…' : dragActive ? 'Drop image to upload' : placeholder}
          </span>
          <span className="text-[10px] text-muted">
            Click to browse or drag &amp; drop · max {formatBytes(maxSize)}
          </span>
        </button>
      )}

      {uploading ? (
        <div
          className="h-1 w-full overflow-hidden rounded-full bg-line/10"
          role="progressbar"
          aria-label="Uploading image"
        >
          <div className="h-full w-1/2 animate-pulse rounded-full bg-accent" />
        </div>
      ) : null}

      {error ? (
        <p className="text-[11px] text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {cropFile && cropAspect ? (
        <ImageCropDialog
          file={cropFile}
          aspect={cropAspect}
          onCancel={() => finishCrop(null)}
          onApply={(blob) => finishCrop(blob)}
        />
      ) : null}
    </div>
  );
}

export default ImageUpload;
