/** "NPR 6,800" */
export const npr = (amount) => `NPR ${new Intl.NumberFormat('en-IN').format(amount ?? 0)}`;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "7 days", "3 hours", "1 hour 30 min" or "45 min" */
export function duration({ durationDays, durationMins }) {
  if (durationDays) return plural(durationDays, 'day');
  if (!durationMins) return '';
  const hours = Math.floor(durationMins / 60);
  const mins = durationMins % 60;
  return [hours && plural(hours, 'hour'), mins && `${mins} min`].filter(Boolean).join(' ');
}
