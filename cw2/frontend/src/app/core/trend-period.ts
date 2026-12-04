export function trendPeriod(value: string, interval: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (interval === 'quarter')
    return `Q${Math.floor(date.getUTCMonth() / 3) + 1} ${date.getUTCFullYear()}`;
  const text = new Intl.DateTimeFormat('en-GB', {
    ...(interval === 'month' ? {} : { day: '2-digit' as const }),
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  return interval === 'week' ? `Week of ${text}` : text;
}
