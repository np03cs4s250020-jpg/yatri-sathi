import sharp from 'sharp';

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_SIDE = 2400; // plenty to read a licence number, and keeps files small

/** Reads the first bytes: the browser's content type and file name can be faked. */
export function sniffDocumentType(buf) {
  if (!buf || buf.length < 8) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  if (buf.toString('ascii', 0, 5) === '%PDF-') return 'application/pdf';
  return null;
}

function unreadable() {
  const err = new Error('We couldn’t read that file. Please upload a clear JPG, PNG or PDF.');
  err.status = 400;
  return err;
}

/**
 * Gets a document ready to store. Photos are re-encoded as JPEG, which applies their rotation and
 * drops EXIF data such as the GPS location phones add. PDFs are stored as they are.
 * Returns { body, ext, contentType }; throws { status: 400 } for anything else.
 */
export async function prepareDocument(buf) {
  const type = sniffDocumentType(buf);
  if (type === 'application/pdf') {
    if (!buf.includes('%%EOF')) throw unreadable(); // cut-off or not really a PDF
    return { body: buf, ext: 'pdf', contentType: type };
  }
  if (!type) throw unreadable();
  try {
    const body = await sharp(buf, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(MAX_SIDE, MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
    return { body, ext: 'jpg', contentType: 'image/jpeg' };
  } catch {
    throw unreadable();
  }
}
