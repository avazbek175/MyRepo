import { describe, expect, it } from 'vitest';
import { centeredOffset, clampOffset, coverScale, cropRect, outputSize, zoomOffset } from './crop';

const frame = { width: 400, height: 320 };

describe('coverScale', () => {
  it('covers a wide image', () => {
    expect(coverScale({ width: 1000, height: 500 }, frame)).toBeCloseTo(0.64);
  });

  it('covers a tall image', () => {
    expect(coverScale({ width: 500, height: 1000 }, frame)).toBeCloseTo(0.8);
  });

  it('returns 0 for invalid sizes', () => {
    expect(coverScale({ width: 0, height: 100 }, frame)).toBe(0);
  });
});

describe('clampOffset', () => {
  const image = { width: 1000, height: 500 };
  const scale = 0.8; // displayed 800x400 inside 400x320

  it('never leaves an empty edge', () => {
    expect(clampOffset({ x: 100, y: 100 }, image, frame, scale)).toEqual({ x: 0, y: 0 });
    expect(clampOffset({ x: -9999, y: -9999 }, image, frame, scale)).toEqual({ x: -400, y: -80 });
  });

  it('keeps valid offsets', () => {
    expect(clampOffset({ x: -120, y: -40 }, image, frame, scale)).toEqual({ x: -120, y: -40 });
  });
});

describe('centeredOffset', () => {
  it('centers the image in the frame', () => {
    const image = { width: 1000, height: 500 };
    const scale = 0.8;
    expect(centeredOffset(image, frame, scale)).toEqual({ x: -200, y: -40 });
  });
});

describe('zoomOffset', () => {
  it('keeps the image point under the frame center', () => {
    const offset = { x: -120, y: -40 };
    const oldScale = 0.8;
    const newScale = 1.2;
    const next = zoomOffset(offset, oldScale, newScale, frame);
    const centerX = frame.width / 2;
    const centerY = frame.height / 2;
    expect((centerX - next.x) / newScale).toBeCloseTo((centerX - offset.x) / oldScale);
    expect((centerY - next.y) / newScale).toBeCloseTo((centerY - offset.y) / oldScale);
  });
});

describe('cropRect', () => {
  it('stays inside the natural image bounds', () => {
    const image = { width: 1000, height: 500 };
    const scale = 0.8;
    const offset = centeredOffset(image, frame, scale);
    const rect = cropRect(offset, frame, scale, image);
    expect(rect.sx).toBeGreaterThanOrEqual(0);
    expect(rect.sy).toBeGreaterThanOrEqual(0);
    expect(rect.sx + rect.sw).toBeLessThanOrEqual(image.width + 1e-9);
    expect(rect.sy + rect.sh).toBeLessThanOrEqual(image.height + 1e-9);
    expect(rect.sw).toBeCloseTo(frame.width / scale);
    expect(rect.sh).toBeCloseTo(frame.height / scale);
  });

  it('returns an empty rect when there is no scale', () => {
    expect(cropRect({ x: 0, y: 0 }, frame, 0, { width: 10, height: 10 })).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
  });
});

describe('outputSize', () => {
  it('matches the 5:4 homepage hero aspect', () => {
    expect(outputSize(5 / 4)).toEqual({ width: 1200, height: 960 });
  });

  it('caps very tall aspects by height', () => {
    expect(outputSize(1 / 2, 1200, 1200)).toEqual({ width: 600, height: 1200 });
  });

  it('falls back for invalid aspects', () => {
    expect(outputSize(0)).toEqual({ width: 1200, height: 1200 });
  });
});
