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
