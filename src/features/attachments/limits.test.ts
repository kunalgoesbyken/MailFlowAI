import { describe, expect, it } from 'vitest';
import { formatBytes } from './limits';

const unit = (value: number, name: string, digits: number) =>
  new Intl.NumberFormat(undefined, { style: 'unit', unit: name, unitDisplay: 'short', maximumFractionDigits: digits }).format(value);

describe('formatBytes', () => {
  it('picks the largest decimal unit below the size', () => {
    expect(formatBytes(512)).toBe(unit(512, 'byte', 0));
    expect(formatBytes(1_500)).toBe(unit(1.5, 'kilobyte', 1));
    expect(formatBytes(18_000_000)).toBe(unit(18, 'megabyte', 1));
    expect(formatBytes(2_500_000_000_000)).toBe(unit(2500, 'gigabyte', 1));
  });

  it('formats numbers for the reader locale', () => {
    expect(formatBytes(1_500)).toMatch(/1[.,]5/);
  });
});
