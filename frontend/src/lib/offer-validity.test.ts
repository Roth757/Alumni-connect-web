import { describe, expect, it } from 'vitest';
import {
  formatApiDate,
  isApiDateExpired,
  isApiDateWithinDays,
  parseApiDateTimestamp,
} from '@/lib/offer-validity';

describe('offer validity helpers', () => {
  it('parses date-only API values as local calendar dates', () => {
    expect(parseApiDateTimestamp('2026-04-10')).toBe(
      new Date(2026, 3, 10, 0, 0, 0, 0).getTime()
    );
    expect(parseApiDateTimestamp('2026-04-10', 'end')).toBe(
      new Date(2026, 3, 10, 23, 59, 59, 999).getTime()
    );
  });

  it('does not expire an offer before the local expiry day ends', () => {
    const middayOnExpiry = new Date(2026, 3, 10, 12, 0, 0, 0).getTime();

    expect(isApiDateExpired('2026-04-10', middayOnExpiry)).toBe(false);
  });

  it('expires an offer after the local expiry day ends', () => {
    const nextDay = new Date(2026, 3, 11, 0, 0, 0, 0).getTime();

    expect(isApiDateExpired('2026-04-10', nextDay)).toBe(true);
  });

  it('keeps expiring-soon checks aligned with local calendar dates', () => {
    const startOfWindow = new Date(2026, 3, 10, 0, 0, 0, 0).getTime();

    expect(isApiDateWithinDays('2026-04-12', 3, startOfWindow)).toBe(true);
    expect(isApiDateWithinDays('2026-04-15', 3, startOfWindow)).toBe(false);
  });

  it('formats date-only values without shifting the displayed day', () => {
    expect(formatApiDate('2026-04-10')).toBe(
      new Date(2026, 3, 10, 0, 0, 0, 0).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    );
  });

  it('preserves timestamp parsing for full ISO datetimes', () => {
    const value = '2026-04-10T15:30:45.000Z';

    expect(parseApiDateTimestamp(value)).toBe(new Date(value).getTime());
  });
});
