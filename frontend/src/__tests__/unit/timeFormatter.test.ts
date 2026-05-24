/**
 * Unit tests for timeFormatter utility
 */
import { describe, it, expect } from 'vitest';
import { formatTime } from '../../utils/timeFormatter';

describe('formatTime', () => {
  it('returns "0s" for 0 seconds', () => {
    expect(formatTime(0)).toBe('0s');
  });

  it('returns "0s" for negative values', () => {
    expect(formatTime(-10)).toBe('0s');
  });

  it('returns "0s" for NaN / falsy values', () => {
    expect(formatTime(NaN)).toBe('0s');
  });

  it('formats seconds only (< 60s)', () => {
    expect(formatTime(45)).toBe('45s');
    expect(formatTime(1)).toBe('1s');
    expect(formatTime(59)).toBe('59s');
  });

  it('formats minutes and seconds', () => {
    expect(formatTime(60)).toBe('1m');
    expect(formatTime(90)).toBe('1m 30s');
    expect(formatTime(125)).toBe('2m 5s');
  });

  it('formats hours, minutes, and seconds', () => {
    expect(formatTime(3600)).toBe('1h');
    expect(formatTime(3661)).toBe('1h 1m 1s');
    expect(formatTime(7384)).toBe('2h 3m 4s');
  });

  it('omits zero-value segments (except seconds when all others are 0)', () => {
    // 2h 0m 0s → "2h"
    expect(formatTime(7200)).toBe('2h');
    // 2h 30m 0s → "2h 30m"
    expect(formatTime(9000)).toBe('2h 30m');
  });
});
