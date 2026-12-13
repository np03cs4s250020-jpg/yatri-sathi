import { Router } from 'express';
import { privateStorage } from '../services/privateStorage.service.js';

/**
 * Local private storage only: opens a document through a signed link that expires
 * (S3 and Cloudinary check their own signed links). Without a valid link: 403, and nothing
 * says whether the file exists.
 */
const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const file = await privateStorage().readSigned(req.query);
    if (!file) return res.status(403).json({ error: 'This link is not valid or has expired' });
    res.set({
      'Content-Type': file.contentType || 'application/octet-stream',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      'Content-Disposition': 'inline',
    });
    return res.send(file.body);
  } catch (err) {
    return next(err);
  }
});

export default router;
