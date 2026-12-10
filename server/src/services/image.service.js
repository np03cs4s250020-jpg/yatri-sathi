import sharp from 'sharp';

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const AVATAR_SIZE = 512;

/** Reads the first bytes of the file: the browser's content type and file name can be faked. */
export function sniffImageType(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
    return 'image/webp';
  return null;
}

/**
 * Turns an uploaded photo into a square 512 px WebP. Re-encoding drops EXIF data (such as the
 * GPS location phones add), applies the photo's rotation, and leaves nothing but pixels.
 * Throws { status: 400 } when the file is not a readable image.
 */
export async function toAvatar(buf) {
  try {
    return await sharp(buf, { limitInputPixels: 40_000_000 }) // ~40 MP stops decompression bombs
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover', position: 'attention' })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    const err = new Error('We couldn’t read that photo. Please try a different JPG, PNG or WebP.');
    err.status = 400;
    throw err;
  }
}
