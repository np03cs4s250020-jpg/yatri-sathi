import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v2 as cloudinary } from 'cloudinary';
import { checkLinkSignature, signLink } from './secrets.service.js';

/**
 * Where identity documents and guide licences are stored. Nothing here is ever public: a file can
 * only be opened through a signed link that expires (an admin asks for one when reviewing).
 *   PRIVATE_STORAGE_DRIVER (defaults to STORAGE_DRIVER, then local):
 *   local:      server/private-uploads, outside every public folder; links are HMAC-signed API URLs.
 *   s3:         S3_PRIVATE_BUCKET with server-side encryption; links are pre-signed GET URLs.
 *   cloudinary: "authenticated" uploads (no public URL); links are signed, expiring download URLs.
 * Every driver has putPrivate, deletePrivate and signedUrl.
 */

export const DEFAULT_LINK_SECONDS = 5 * 60;
export const PRIVATE_DIR =
  process.env.PRIVATE_UPLOADS_DIR ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../private-uploads');
export const PRIVATE_FILES_ROUTE = '/api/private-files';

const SAFE_KEY = /^[a-z0-9]+(\/[a-z0-9-]+)*\.[a-z0-9]+$/;
export function checkKey(key) {
  if (!SAFE_KEY.test(key || '')) throw new Error(`Unsafe storage key: ${key}`);
}

export const CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };
const extOf = (key) => key.split('.').pop();

export function localPrivateDriver({ dir = PRIVATE_DIR, now = Date.now } = {}) {
  return {
    async putPrivate(key, body) {
      checkKey(key);
      const file = path.join(dir, key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body, { mode: 0o600 });
    },
    async deletePrivate(key) {
      checkKey(key);
      await rm(path.join(dir, key), { force: true });
    },
    async signedUrl(key, { expiresIn = DEFAULT_LINK_SECONDS } = {}) {
      checkKey(key);
      const exp = Math.floor(now() / 1000) + expiresIn;
      const params = new URLSearchParams({ key, exp: String(exp), sig: signLink(`${key}:${exp}`) });
      return `${PRIVATE_FILES_ROUTE}?${params}`;
    },
    /** For the local download route: the file, or null when the link is wrong or has expired. */
    async readSigned({ key, exp, sig }) {
      try {
        checkKey(key);
      } catch {
        return null;
      }
      if (!/^\d+$/.test(String(exp)) || Number(exp) < Math.floor(now() / 1000)) return null;
      if (!checkLinkSignature(`${key}:${exp}`, sig)) return null;
      try {
        return {
          body: await readFile(path.join(dir, key)),
          contentType: CONTENT_TYPES[extOf(key)],
        };
      } catch {
        return null;
      }
    },
  };
}

export function s3PrivateDriver({
  client = new S3Client({ region: process.env.AWS_REGION }),
  bucket = process.env.S3_PRIVATE_BUCKET,
  presign = getSignedUrl,
} = {}) {
  if (!bucket) throw new Error('S3_PRIVATE_BUCKET is not set');
  return {
    async putPrivate(key, body, contentType) {
      checkKey(key);
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          ServerSideEncryption: 'AES256', // the bucket also blocks all public access
          CacheControl: 'private, no-store',
        }),
      );
    },
    async deletePrivate(key) {
      checkKey(key);
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
    async signedUrl(key, { expiresIn = DEFAULT_LINK_SECONDS } = {}) {
      checkKey(key);
      return presign(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn });
    },
  };
}

export function cloudinaryPrivateDriver({
  api,
  folder = process.env.CLOUDINARY_FOLDER || 'yatri-sathi',
  now = Date.now,
} = {}) {
  if (!api) {
    if (!process.env.CLOUDINARY_URL) throw new Error('CLOUDINARY_URL is not set');
    cloudinary.config({ secure: true });
    api = { uploader: cloudinary.uploader, utils: cloudinary.utils };
  }
  // Private files live under <folder>/private/…, named without their extension.
  const publicId = (key) =>
    `${folder.replace(/\/+$/, '')}/private/${key.replace(/\.[a-z0-9]+$/, '')}`;
  const options = { type: 'authenticated', resource_type: 'image' }; // PDFs are "image" too
  return {
    async putPrivate(key, body) {
      checkKey(key);
      await new Promise((resolve, reject) => {
        const stream = api.uploader.upload_stream(
          { ...options, public_id: publicId(key), overwrite: false },
          (err, result) => (err ? reject(err) : resolve(result)),
        );
        stream.end(body);
      });
    },
    async deletePrivate(key) {
      checkKey(key);
      await api.uploader.destroy(publicId(key), { ...options, invalidate: true });
    },
    async signedUrl(key, { expiresIn = DEFAULT_LINK_SECONDS } = {}) {
      checkKey(key);
      return api.utils.private_download_url(publicId(key), extOf(key), {
        ...options,
        expires_at: Math.floor(now() / 1000) + expiresIn,
      });
    },
  };
}

const DRIVERS = {
  local: localPrivateDriver,
  s3: s3PrivateDriver,
  cloudinary: cloudinaryPrivateDriver,
};

export function privateDriverName() {
  return process.env.PRIVATE_STORAGE_DRIVER || process.env.STORAGE_DRIVER || 'local';
}

let driver;

/** The configured private driver (created on first use). */
export function privateStorage() {
  if (!driver) {
    const make = DRIVERS[privateDriverName()];
    if (!make) throw new Error(`Unknown PRIVATE_STORAGE_DRIVER: ${privateDriverName()}`);
    driver = make();
  }
  return driver;
}

/** Tests can swap in a fake driver. Pass nothing to go back to the configured one. */
export function setPrivateStorage(next) {
  driver = next;
}
