const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

type DateBoundary = 'start' | 'end';

export const parseApiDateTimestamp = (
  value?: string | null,
  boundary: DateBoundary = 'start'
) => {
  const normalized = String(value || '').trim();
  if (!normalized) return Number.NaN;

  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(normalized);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const monthIndex = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);

    return boundary === 'end'
      ? new Date(year, monthIndex, day, 23, 59, 59, 999).getTime()
      : new Date(year, monthIndex, day, 0, 0, 0, 0).getTime();
  }

  const timestamp = new Date(normalized).getTime();
  return Number.isNaN(timestamp) ? Number.NaN : timestamp;
};

export const formatApiDate = (value?: string | null) => {
  const timestamp = parseApiDateTimestamp(value);
  if (Number.isNaN(timestamp)) return 'Date TBD';

  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const isApiDateExpired = (value?: string | null, now = Date.now()) => {
  const expiry = parseApiDateTimestamp(value, 'end');
  if (Number.isNaN(expiry)) return false;
  return expiry < now;
};

export const isApiDateWithinDays = (
  value?: string | null,
  windowDays = 10,
  now = Date.now()
) => {
  const target = parseApiDateTimestamp(value, 'end');
  if (Number.isNaN(target) || target < now) return false;
  return target - now <= windowDays * DAY_IN_MS;
};
