// Profile limits shared with the server (server/src/models/User.js).
export const BIO_MAX = 500;

export const TREK_REGIONS = [
  'Everest',
  'Annapurna',
  'Langtang',
  'Manaslu',
  'Mustang',
  'Dolpo',
  'Kanchenjunga',
  'Makalu',
  'Rolwaling',
  'Far West',
];

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Checked in the browser for a quick answer; the server checks the file again. */
export function photoProblem(file) {
  if (!PHOTO_TYPES.includes(file.type)) return 'Upload a JPG, PNG or WebP photo';
  if (file.size > MAX_PHOTO_BYTES) return 'Your photo must be 5 MB or smaller';
  return null;
}
