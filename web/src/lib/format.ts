export function formatCompactCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(value));
}

function toTitleCaseFromSnake(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

/** Formats raw short category enum codes into readable user-facing labels. */
export function formatShortCategory(raw?: string | null): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return 'Fast Clip';
  const upper = cleaned.toUpperCase();
  if (upper === 'GOALS_SKILLS') return 'Goals & Skills';
  if (upper === 'MOMENTS') return 'Moments';
  return toTitleCaseFromSnake(cleaned);
}

/** Formats raw match status enum codes into readable user-facing labels. */
export function formatMatchStatus(raw?: string | null): string {
  const cleaned = (raw ?? '').trim();
  if (!cleaned) return 'Match';
  switch (cleaned.toUpperCase()) {
    case 'IN_PLAY':
    case 'LIVE':
      return 'Live';
    case 'PAUSED':
      return 'HT';
    case 'FINISHED':
    case 'AWARDED':
      return 'FT';
    case 'TIMED':
    case 'SCHEDULED':
      return 'Upcoming';
    case 'POSTPONED':
      return 'Postponed';
    case 'CANCELLED':
    case 'ABANDONED':
      return 'Cancelled';
    default:
      return toTitleCaseFromSnake(cleaned);
  }
}
