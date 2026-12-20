import { useEffect, useId, useRef, useState } from 'react';
import { MAX_APPLICATION_FILE_SIZE_BYTES as SHARED_MAX_APPLICATION_FILE_SIZE_BYTES } from '@portfolio/shared';
import { formatBytes, formatNumber } from '@/lib/utils';

export const FILE_SIZE_UNITS = ['KB', 'MB', 'GB'] as const;
export type FileSizeUnit = (typeof FILE_SIZE_UNITS)[number];

/** Keep in sync with the API schema limit (`fileSizeBytes.max`). */
export const MAX_APPLICATION_FILE_SIZE_BYTES = SHARED_MAX_APPLICATION_FILE_SIZE_BYTES;

const UNIT_FACTORS: Record<FileSizeUnit, number> = {
  KB: 1024,
  MB: 1024 * 1024,
  GB: 1024 * 1024 * 1024,
};

/** Formats a unit amount without trailing floating-point noise. */
export function formatFileSizeAmount(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  return String(Number(amount.toFixed(3)));
}

/**
 * Splits a byte count into a readable amount and the largest sensible unit.
 * Used when editing an existing record so 48234496 shows as "46 MB".
 */
export function bytesToFileSizeInput(bytes: number): { amount: string; unit: FileSizeUnit } {
  if (!Number.isFinite(bytes) || bytes <= 0) return { amount: '', unit: 'MB' };
  const unit: FileSizeUnit =
    bytes >= UNIT_FACTORS.GB ? 'GB' : bytes >= UNIT_FACTORS.MB ? 'MB' : 'KB';
  return { amount: formatFileSizeAmount(bytes / UNIT_FACTORS[unit]), unit };
}

/**
 * Validates an amount + unit pair and converts it to bytes.
 * Empty input is allowed (the field is optional) and yields `bytes: null`.
 */
export function parseFileSize(
  amount: string,
  unit: FileSizeUnit,
  maxBytes: number = MAX_APPLICATION_FILE_SIZE_BYTES,
): { bytes: number | null; error: string | null } {
  const trimmed = amount.trim().replace(',', '.');
  if (trimmed === '') return { bytes: null, error: null };
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return { bytes: null, error: 'Enter a valid number, e.g. 4.5.' };
  }
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { bytes: null, error: 'File size must be greater than zero.' };
  }
  const bytes = Math.round(numeric * UNIT_FACTORS[unit]);
  if (bytes < 1) {
    return { bytes: null, error: 'File size must be greater than zero.' };
  }
  if (bytes > maxBytes) {
    return {
      bytes: null,
      error: `File size cannot exceed ${formatBytes(maxBytes)} (${formatNumber(maxBytes)} bytes).`,
    };
  }
  return { bytes, error: null };
}

export interface FileSizeInputProps {
  id?: string;
  /** Current size in bytes, as a string (empty when unset). */
  value: string;
  /** Called with the converted size in bytes (empty string when cleared). */
  onChange: (bytes: string) => void;
  /** Reports the current validation error so the parent can block submission. */
  onValidationChange?: (error: string | null) => void;
  maxBytes?: number;
  disabled?: boolean;
}

/**
 * Numeric amount + unit selector (KB/MB/GB) that converts to bytes.
 * - Decimals and whole numbers are accepted.
 * - Changing the unit only reformats the display; the exact byte value is kept.
 * - An existing byte value is shown in the largest sensible unit.
 */
export function FileSizeInput({
  id,
  value,
  onChange,
  onValidationChange,
  maxBytes = MAX_APPLICATION_FILE_SIZE_BYTES,
  disabled = false,
}: FileSizeInputProps) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;

  const initial = value ? bytesToFileSizeInput(Number(value)) : { amount: '', unit: 'MB' as FileSizeUnit };
  const [amount, setAmount] = useState(initial.amount);
  const [unit, setUnit] = useState<FileSizeUnit>(initial.unit);
  // Exact bytes last known to be valid, so unit changes never lose precision.
  const exactBytesRef = useRef(value);
  const lastValueRef = useRef(value);

  // Re-sync when the parent value changes from outside (edit load, form reset).
  useEffect(() => {
    if (value === lastValueRef.current) return;
    lastValueRef.current = value;
    exactBytesRef.current = value;
    if (!value) {
      setAmount('');
      setUnit('MB');
      return;
    }
    const next = bytesToFileSizeInput(Number(value));
    setAmount(next.amount);
    setUnit(next.unit);
  }, [value]);

  const parsed = parseFileSize(amount, unit, maxBytes);

  useEffect(() => {
    onValidationChange?.(parsed.error);
  }, [parsed.error, onValidationChange]);

  function handleAmount(next: string) {
    setAmount(next);
    const result = parseFileSize(next, unit, maxBytes);
    if (result.error) return;
    const bytes = result.bytes === null ? '' : String(result.bytes);
    exactBytesRef.current = bytes;
    lastValueRef.current = bytes;
    onChange(bytes);
  }

  function handleUnit(next: FileSizeUnit) {
    setUnit(next);
    // A unit change is only a display change: the byte value stays identical.
    const exact = Number(exactBytesRef.current);
    if (exactBytesRef.current && Number.isFinite(exact)) {
      setAmount(formatFileSizeAmount(exact / UNIT_FACTORS[next]));
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex gap-2">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={amount}
          onChange={(event) => handleAmount(event.target.value)}
          disabled={disabled}
          className="input min-w-0 flex-1"
          placeholder="e.g. 4.5"
          aria-invalid={Boolean(parsed.error)}
        />
        <select
          aria-label="File size unit"
          value={unit}
          onChange={(event) => handleUnit(event.target.value as FileSizeUnit)}
          disabled={disabled}
          className="input w-24 shrink-0"
        >
          {FILE_SIZE_UNITS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
      {parsed.bytes !== null ? (
        <p className="hint">{formatNumber(parsed.bytes)} bytes</p>
      ) : null}
    </div>
  );
}

export default FileSizeInput;
