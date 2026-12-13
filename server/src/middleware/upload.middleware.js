import multer from 'multer';
import { DOCUMENT_TYPES, MAX_DOCUMENT_BYTES } from '../services/document.service.js';
import { MAX_PHOTO_BYTES } from '../services/image.service.js';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
export const BAD_TYPE = 'Upload a JPG, PNG or WebP photo';
export const TOO_BIG = 'Your photo must be 5 MB or smaller';

const upload = multer({
  storage: multer.memoryStorage(), // nothing touches the disk until it has been checked
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0, parts: 2 },
  fileFilter(req, file, cb) {
    // A quick first check; the file's real bytes are checked again in the controller.
    if (ALLOWED.includes(file.mimetype)) return cb(null, true);
    const err = new Error(BAD_TYPE);
    err.status = 400;
    return cb(err);
  },
});

/** One photo in the `photo` field, as { error } JSON on any problem. */
export function singlePhoto(req, res, next) {
  upload.single('photo')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? TOO_BIG
          : err.code === 'LIMIT_UNEXPECTED_FILE'
            ? 'Send one photo in the “photo” field'
            : 'That upload could not be read. Please try again.';
      return res.status(400).json({ error: message });
    }
    if (err.status === 400) return res.status(400).json({ error: err.message });
    return next(err);
  });
}

// Identity documents (US-019): the front, and the back for documents that have one.
export const DOC_BAD_TYPE = 'Upload a JPG, PNG or PDF';
export const DOC_TOO_BIG = 'Each document must be 10 MB or smaller';

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_BYTES, files: 2, fields: 0, parts: 3 },
  fileFilter(req, file, cb) {
    if (DOCUMENT_TYPES.includes(file.mimetype)) return cb(null, true);
    const err = new Error(DOC_BAD_TYPE);
    err.status = 400;
    return cb(err);
  },
});

/** `front` (required) and `back` (optional), one file each, as { error } JSON on any problem. */
export function idDocuments(req, res, next) {
  documentUpload.fields([
    { name: 'front', maxCount: 1 },
    { name: 'back', maxCount: 1 },
  ])(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? DOC_TOO_BIG
          : err.code === 'LIMIT_UNEXPECTED_FILE'
            ? 'Send the front of your ID in “front” and, if it has one, the back in “back”'
            : 'That upload could not be read. Please try again.';
      return res.status(400).json({ error: message });
    }
    if (err.status === 400) return res.status(400).json({ error: err.message });
    return next(err);
  });
}
