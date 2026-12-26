// Document limits shared with the server (server/src/services/document.service.js).
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

/** Checked in the browser for a quick answer; the server checks the file again. */
export function documentProblem(file) {
  if (!DOCUMENT_TYPES.includes(file.type)) return 'Upload a JPG, PNG or PDF';
  if (file.size > MAX_DOCUMENT_BYTES) return 'Each document must be 10 MB or smaller';
  return null;
}

/** "3 Dec" */
export const shortDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(value))
    : '';

/** "31 Mar 2028" from "2028-03-31" (read as a calendar date, not a moment in time). */
export const longDate = (ymd) =>
  ymd
    ? new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(`${ymd}T00:00:00Z`))
    : '';

/** Today in the browser's time zone as YYYY-MM-DD; the server checks again in Nepal time. */
export function todayYmd(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Mar 2028" from a date or "2028-03-31". */
export const monthYear = (value) =>
  value
    ? new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(value),
      )
    : '';

/** "Sent today", "1 day waiting", "3 days waiting" */
export function waitingFor(submittedAt, now = Date.now()) {
  if (!submittedAt) return 'Waiting';
  const days = Math.floor((now - new Date(submittedAt).getTime()) / 86_400_000);
  if (days < 1) return 'Sent today';
  return `${days} ${days === 1 ? 'day' : 'days'} waiting`;
}
