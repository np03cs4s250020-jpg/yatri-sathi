import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

/**
 * Where public photos (avatars, later listing photos) are stored.
 *   STORAGE_DRIVER=local (default): files go in server/uploads and are served at /uploads.
 *   STORAGE_DRIVER=s3: files go in S3_PUBLIC_BUCKET; S3_PUBLIC_URL can point at CloudFront.
 * Both drivers have the same two methods, so nothing else changes when moving to AWS.
 */

export const UPLOADS_DIR =
  process.env.UPLOADS_DIR ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
export const UPLOADS_ROUTE = '/uploads';

// Keys are made by the server (never from a file name), but check anyway.
const SAFE_KEY = /^[a-z0-9]+(\/[a-z0-9-]+)*\.[a-z0-9]+$/;
function checkKey(key) {
  if (!SAFE_KEY.test(key)) throw new Error(`Unsafe storage key: ${key}`);
}

export function localDriver(dir = UPLOADS_DIR) {
  return {
    async putPublic(key, body) {
      checkKey(key);
      const file = path.join(dir, key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
      return `${UPLOADS_ROUTE}/${key}`;
    },
    async deletePublic(key) {
      checkKey(key);
      await rm(path.join(dir, key), { force: true });
    },
  };
}

export function s3Driver({
  client = new S3Client({ region: process.env.AWS_REGION }),
  bucket = process.env.S3_PUBLIC_BUCKET,
  region = process.env.AWS_REGION,
  publicUrl = process.env.S3_PUBLIC_URL,
} = {}) {
  if (!bucket) throw new Error('S3_PUBLIC_BUCKET is not set');
  const base = (publicUrl || `https://${bucket}.s3.${region}.amazonaws.com`).replace(/\/$/, '');
  return {
    async putPublic(key, body, contentType) {
      checkKey(key);
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          CacheControl: 'public, max-age=31536000, immutable', // each upload gets a new key
        }),
      );
      return `${base}/${key}`;
    },
    async deletePublic(key) {
      checkKey(key);
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}

let driver;

/** The configured driver (created on first use). */
export function storage() {
  if (!driver) driver = process.env.STORAGE_DRIVER === 's3' ? s3Driver() : localDriver();
  return driver;
}

/** Tests can swap in a fake driver. Pass nothing to go back to the configured one. */
export function setStorage(next) {
  driver = next;
}
