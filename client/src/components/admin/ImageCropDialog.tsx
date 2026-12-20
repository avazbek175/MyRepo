import { useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { Modal } from '@/components/ui';
import { centeredOffset, clampOffset, coverScale, cropRect, outputSize, zoomOffset, type Point, type Size } from '@/lib/crop';

const MAX_ZOOM = 3;
const MIN_ZOOM = 1;

export interface ImageCropDialogProps {
  file: File;
  /** Width / height of the final display area (5 / 4 for the homepage hero card). */
  aspect: number;
  onCancel: () => void;
  /** Receives the cropped JPEG blob; the caller uploads it with the existing flow. */
  onApply: (blob: Blob) => void;
}

/**
 * Interactive crop editor: drag to reposition, zoom, live preview, apply/cancel.
 * The crop frame uses the exact aspect ratio of the target display area.
 */
export function ImageCropDialog({ file, aspect, onCancel, onApply }: ImageCropDialogProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; offsetX: number; offsetY: number } | null>(null);
  const [loaded, setLoaded] = useState<{ image: HTMLImageElement; url: string } | null>(null);
  const [frame, setFrame] = useState<Size>({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });

  const imageSize = useMemo<Size>(
    () => ({ width: loaded?.image.naturalWidth ?? 0, height: loaded?.image.naturalHeight ?? 0 }),
    [loaded],
  );
  const scale = coverScale(imageSize, frame) * zoom;
  const target = outputSize(aspect);

  // Load the selected file into an off-DOM image (object URL revoked on cleanup).
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const element = frameRef.current;
      const initialFrame = element ? { width: element.clientWidth, height: element.clientHeight } : { width: 0, height: 0 };
      const size = { width: image.naturalWidth, height: image.naturalHeight };
      setOffset(centeredOffset(size, initialFrame, coverScale(size, initialFrame)));
      setLoaded({ image, url });
    };
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Track the responsive frame size.
  useEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const update = () => setFrame({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Keep the image covering the frame whenever the frame or zoom changes.
  useEffect(() => {
    if (!loaded) return;
    setOffset((previous) => (frame.width === 0 || scale <= 0 ? previous : clampOffset(previous, imageSize, frame, scale)));
  }, [loaded, frame, imageSize, scale]);

  // Live preview of the exact cropped output.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !loaded || frame.width === 0 || scale <= 0) return;
    const preview = outputSize(aspect, 320, 320);
    canvas.width = preview.width;
    canvas.height = preview.height;
    const context = canvas.getContext('2d');
    if (!context) return;
    const rect = cropRect(offset, frame, scale, imageSize);
    context.imageSmoothingQuality = 'high';
    context.drawImage(loaded.image, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, preview.width, preview.height);
  }, [loaded, offset, scale, frame, aspect, imageSize]);

  function updateZoom(next: number) {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(next * 100) / 100));
    if (!loaded || frame.width === 0 || scale <= 0) {
      setZoom(clamped);
      return;
    }
    const base = coverScale(imageSize, frame);
    const nextScale = base * clamped;
    setOffset(clampOffset(zoomOffset(offset, scale, nextScale, frame), imageSize, frame, nextScale));
    setZoom(clamped);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!loaded) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { startX: event.clientX, startY: event.clientY, offsetX: offset.x, offsetY: offset.y };
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || scale <= 0) return;
    setOffset(
      clampOffset(
        { x: drag.offsetX + (event.clientX - drag.startX), y: drag.offsetY + (event.clientY - drag.startY) },
        imageSize,
        frame,
        scale,
      ),
    );
  }

  function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      // pointer may already be released
    }
  }

  function handleApply() {
    if (!loaded || frame.width === 0 || scale <= 0) return;
    const rect = cropRect(offset, frame, scale, imageSize);
    if (rect.sw <= 0 || rect.sh <= 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#0e1012';
    context.fillRect(0, 0, target.width, target.height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(loaded.image, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, target.width, target.height);
    canvas.toBlob(
      (blob) => {
        if (blob) onApply(blob);
      },
      'image/jpeg',
      0.92,
    );
  }

  return (
    <Modal
      open
      onClose={onCancel}
      title="Crop profile image"
      description={`Drag to reposition and zoom. The frame matches the homepage hero card (${Math.round(aspect * 100) / 100}:1).`}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary btn-sm" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={handleApply} disabled={!loaded || frame.width === 0}>
            Apply crop
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-5 md:flex-row">
        <div className="min-w-0 flex-1">
          <div
            ref={frameRef}
            className="relative mx-auto w-full max-w-[560px] touch-none select-none overflow-hidden rounded-xl border border-line/15 bg-black"
            style={{ aspectRatio: String(aspect) }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="application"
            aria-label="Image crop area"
          >
            {loaded ? (
              <img
                src={loaded.url}
                alt=""
                draggable={false}
                className="pointer-events-none absolute left-0 top-0 max-w-none select-none"
                style={{
                  width: imageSize.width * scale,
                  height: imageSize.height * scale,
                  transform: `translate(${offset.x}px, ${offset.y}px)`,
                }}
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, index) => (
                <div key={index} className="border border-white/10" />
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <button type="button" className="icon-btn h-8 w-8" onClick={() => updateZoom(zoom - 0.1)} aria-label="Zoom out" disabled={zoom <= MIN_ZOOM}>
              <ZoomOut className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(event) => updateZoom(Number(event.target.value))}
              className="flex-1 accent-accent"
              aria-label="Zoom"
            />
            <button type="button" className="icon-btn h-8 w-8" onClick={() => updateZoom(zoom + 0.1)} aria-label="Zoom in" disabled={zoom >= MAX_ZOOM}>
              <ZoomIn className="h-4 w-4" />
            </button>
            <span className="w-10 text-right font-mono text-[10px] text-muted">{Math.round(zoom * 100)}%</span>
          </div>
        </div>

        <div className="w-full shrink-0 md:w-44">
          <p className="label">Preview</p>
          <canvas ref={previewRef} className="mt-2 w-full rounded-lg border border-line/10 bg-black" style={{ aspectRatio: String(aspect) }} />
          <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
            Final: {target.width}×{target.height} px JPEG.
          </p>
        </div>
      </div>
    </Modal>
  );
}

export default ImageCropDialog;
