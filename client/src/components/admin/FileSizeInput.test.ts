import { describe, expect, it } from 'vitest';
import {
  MAX_APPLICATION_FILE_SIZE_BYTES,
  bytesToFileSizeInput,
  parseFileSize,
} from './FileSizeInput';

describe('parseFileSize', () => {
  it('converts 500 KB to 512000 bytes', () => {
    expect(parseFileSize('500', 'KB')).toEqual({ bytes: 512000, error: null });
  });

  it('converts 4.5 MB to 4718592 bytes', () => {
    expect(parseFileSize('4.5', 'MB')).toEqual({ bytes: 4718592, error: null });
  });

  it('converts 1.5 GB to 1610612736 bytes', () => {
    expect(parseFileSize('1.5', 'GB')).toEqual({ bytes: 1610612736, error: null });
  });

  it('accepts comma decimals and whole numbers', () => {
    expect(parseFileSize('4,5', 'MB').bytes).toBe(4718592);
    expect(parseFileSize('1', 'GB').bytes).toBe(1073741824);
  });

  it('treats empty input as unset', () => {
    expect(parseFileSize('   ', 'MB')).toEqual({ bytes: null, error: null });
  });

  it('rejects invalid, zero and negative values', () => {
    expect(parseFileSize('abc', 'MB').error).toBeTruthy();
    expect(parseFileSize('', 'KB').error).toBeNull();
    expect(parseFileSize('0', 'MB').error).toBeTruthy();
    expect(parseFileSize('-5', 'MB').error).toBeTruthy();
    expect(parseFileSize('1.2.3', 'MB').error).toBeTruthy();
  });

  it('enforces the 2,147,000,000 byte maximum after conversion', () => {
    expect(MAX_APPLICATION_FILE_SIZE_BYTES).toBe(2_147_000_000);
    expect(parseFileSize('2', 'GB').error).toBeTruthy();
    expect(parseFileSize('2048', 'MB').error).toBeTruthy();
    expect(parseFileSize('2047', 'MB').error).toBeNull();
    expect(parseFileSize('2047.99', 'MB').error).toBeTruthy();
    expect(parseFileSize('2047', 'MB').bytes).toBeLessThanOrEqual(MAX_APPLICATION_FILE_SIZE_BYTES);
  });
});

describe('bytesToFileSizeInput', () => {
  it('picks the largest sensible unit', () => {
    expect(bytesToFileSizeInput(512000)).toEqual({ amount: '500', unit: 'KB' });
    expect(bytesToFileSizeInput(4718592)).toEqual({ amount: '4.5', unit: 'MB' });
    expect(bytesToFileSizeInput(1610612736)).toEqual({ amount: '1.5', unit: 'GB' });
  });

  it('returns an empty value for unset sizes', () => {
    expect(bytesToFileSizeInput(0)).toEqual({ amount: '', unit: 'MB' });
  });

  it('round-trips through parseFileSize', () => {
    for (const bytes of [512000, 4718592, 1610612736, 169189]) {
      const { amount, unit } = bytesToFileSizeInput(bytes);
      const parsed = parseFileSize(amount, unit);
      expect(parsed.error).toBeNull();
      // Displayed amounts are rounded to 3 decimals, so tiny differences are expected.
      expect(Math.abs((parsed.bytes ?? 0) - bytes)).toBeLessThanOrEqual(unit === 'GB' ? 1_000_000 : 1024);
    }
  });
});
