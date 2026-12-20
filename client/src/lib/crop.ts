export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** Smallest scale at which the image fully covers the frame. */
export function coverScale(image: Size, frame: Size): number {
  if (image.width <= 0 || image.height <= 0 || frame.width <= 0 || frame.height <= 0) return 0;
  return Math.max(frame.width / image.width, frame.height / image.height);
}

/** Keeps the image covering the frame (no empty edges) by clamping the offset. */
export function clampOffset(offset: Point, image: Size, frame: Size, scale: number): Point {
  const displayWidth = image.width * scale;
  const displayHeight = image.height * scale;
  const minX = Math.min(0, frame.width - displayWidth);
  const minY = Math.min(0, frame.height - displayHeight);
  return {
    x: Math.min(0, Math.max(minX, offset.x)),
    y: Math.min(0, Math.max(minY, offset.y)),
  };
}

/** Offset that centers the image inside the frame at the given scale. */
export function centeredOffset(image: Size, frame: Size, scale: number): Point {
  return clampOffset(
    {
      x: (frame.width - image.width * scale) / 2,
      y: (frame.height - image.height * scale) / 2,
    },
    image,
    frame,
    scale,
  );
}

/** New offset after a zoom change so the image point under the frame center stays put. */
export function zoomOffset(offset: Point, oldScale: number, newScale: number, frame: Size): Point {
  if (oldScale <= 0 || newScale <= 0) return offset;
  const centerX = frame.width / 2;
  const centerY = frame.height / 2;
  const imageX = (centerX - offset.x) / oldScale;
  const imageY = (centerY - offset.y) / oldScale;
  return { x: centerX - imageX * newScale, y: centerY - imageY * newScale };
}

/** Source rectangle (in natural image pixels) covered by the frame. */
export function cropRect(offset: Point, frame: Size, scale: number, image: Size): CropRect {
  if (scale <= 0 || frame.width <= 0 || frame.height <= 0) return { sx: 0, sy: 0, sw: 0, sh: 0 };
  const sx = Math.min(image.width, Math.max(0, -offset.x / scale));
  const sy = Math.min(image.height, Math.max(0, -offset.y / scale));
  const sw = Math.min(image.width - sx, frame.width / scale);
  const sh = Math.min(image.height - sy, frame.height / scale);
  return { sx, sy, sw, sh };
}

/** Output pixel size for an aspect ratio, capped on both axes. */
export function outputSize(aspect: number, maxWidth = 1200, maxHeight = 1200): Size {
  if (!Number.isFinite(aspect) || aspect <= 0) return { width: maxWidth, height: maxWidth };
  let width = maxWidth;
  let height = Math.round(width / aspect);
  if (height > maxHeight) {
    height = maxHeight;
    width = Math.round(height * aspect);
  }
  return { width, height };
}
