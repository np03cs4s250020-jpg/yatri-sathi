import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { sniffImageType, toAvatar } from '../src/services/image.service.js';
import {
  cloudinaryDriver,
  localDriver,
  s3Driver,
  setStorage,
  UPLOADS_DIR,
} from '../src/services/storage.service.js';
import { setAuthCookie } from '../src/services/token.service.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(async () => {
  setStorage(undefined);
  await stopTestDB();
});

const app = createApp();

/** A storage driver that keeps files in memory, like a mocked bucket. */
function fakeStorage() {
  const files = new Map();
  return {
    files,
    async putPublic(key, body, contentType) {
      files.set(key, { body, contentType });
      return `https://photos.example.com/${key}`;
    },
    async deletePublic(key) {
      files.delete(key);
    },
  };
}

const image = (format, size = 800, extra = {}) =>
  sharp({ create: { width: size, height: size / 2, channels: 3, background: '#d81e47' } })
    [format](extra)
    .toBuffer();

async function signedIn(role = 'traveller') {
  const user = new User({
    name: 'Emma Clarke',
    email: `${role}-${Math.random().toString(36).slice(2)}@example.com`,
    country: 'United Kingdom',
    role,
    emailVerified: true,
    twoStep: role === 'traveller' ? {} : { enabled: true, method: 'email' },
  });
  user.password = 'correct-horse-1';
  await user.save();
  let cookie;
  setAuthCookie({ cookie: (name, value) => (cookie = `${name}=${value}`) }, user);
  return { user, cookie };
}

const upload = (cookie, buf, filename = 'me.jpg', contentType = 'image/jpeg') =>
  request(app)
    .put('/api/users/me/avatar')
    .set('Cookie', cookie)
    .attach('photo', buf, { filename, contentType });

describe('PUT /api/users/me/avatar (US-017)', () => {
  let store;
  beforeEach(() => {
    store = fakeStorage();
    setStorage(store);
  });

  it('needs a signed-in user', async () => {
    const res = await request(app)
      .put('/api/users/me/avatar')
      .attach('photo', await image('jpeg'), 'me.jpg');
    expect(res.status).toBe(401);
  });

  it.each([
    ['jpeg', 'me.jpg', 'image/jpeg'],
    ['png', 'me.png', 'image/png'],
    ['webp', 'me.webp', 'image/webp'],
  ])('stores a %s as a 512 px square WebP and updates avatarUrl', async (format, name, type) => {
    const { user, cookie } = await signedIn();
    const res = await upload(cookie, await image(format), name, type);

    expect(res.status).toBe(200);
    const [[key, saved]] = [...store.files];
    expect(key).toMatch(new RegExp(`^avatars/${user.id}/[a-f0-9]{24}\\.webp$`));
    expect(saved.contentType).toBe('image/webp');
    expect(res.body.user.avatarUrl).toBe(`https://photos.example.com/${key}`);
    const meta = await sharp(saved.body).metadata();
    expect(meta).toMatchObject({ format: 'webp', width: 512, height: 512 });

    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(me.body.user.avatarUrl).toBe(res.body.user.avatarUrl);
    expect(me.body.user.avatarKey).toBeUndefined();
  });

  it('works for hosts and guides too', async () => {
    const { cookie } = await signedIn('guide');
    const res = await upload(cookie, await image('jpeg'));
    expect(res.status).toBe(200);
  });

  it('removes EXIF data such as GPS location', async () => {
    const { cookie } = await signedIn();
    const withExif = await image('jpeg', 800);
    const tagged = await sharp(withExif)
      .withExif({ IFD0: { Artist: 'Emma', Copyright: 'secret place' } })
      .jpeg()
      .toBuffer();
    expect((await sharp(tagged).metadata()).exif).toBeDefined();

    await upload(cookie, tagged);
    const [[, saved]] = [...store.files];
    expect((await sharp(saved.body).metadata()).exif).toBeUndefined();
  });

  it('replacing a photo deletes the old one', async () => {
    const { cookie } = await signedIn();
    const first = await upload(cookie, await image('jpeg'));
    const second = await upload(cookie, await image('png'), 'b.png', 'image/png');
    expect(second.body.user.avatarUrl).not.toBe(first.body.user.avatarUrl);
    expect(store.files.size).toBe(1);
    expect(second.body.user.avatarUrl).toContain([...store.files.keys()][0]);
  });

  it('rejects a file over 5 MB with 400 and a clear message', async () => {
    const { cookie } = await signedIn();
    const big = Buffer.concat([await image('jpeg'), Buffer.alloc(5 * 1024 * 1024)]);
    const res = await upload(cookie, big);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Your photo must be 5 MB or smaller');
    expect(store.files.size).toBe(0);
  });

  it('rejects a non-image by its content type', async () => {
    const { cookie } = await signedIn();
    const res = await upload(cookie, Buffer.from('%PDF-1.7 hello'), 'cv.pdf', 'application/pdf');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Upload a JPG, PNG or WebP photo');
  });

  it('rejects a non-image that pretends to be a JPG', async () => {
    const { cookie } = await signedIn();
    const res = await upload(cookie, Buffer.from('<script>alert(1)</script>'.repeat(4)));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Upload a JPG, PNG or WebP photo');
    expect(store.files.size).toBe(0);
  });

  it('rejects a GIF', async () => {
    const { cookie } = await signedIn();
    const gif = await sharp({
      create: { width: 20, height: 20, channels: 3, background: '#000' },
    })
      .gif()
      .toBuffer();
    const res = await upload(cookie, gif, 'a.gif', 'image/gif');
    expect(res.status).toBe(400);
  });

  it('rejects a broken image with a clear message', async () => {
    const { cookie } = await signedIn();
    const broken = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
    const res = await upload(cookie, broken);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/couldn’t read that photo/);
  });

  it('asks for a photo when none is sent', async () => {
    const { cookie } = await signedIn();
    const res = await request(app).put('/api/users/me/avatar').set('Cookie', cookie);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Choose a photo to upload');
  });

  it('rejects a different field name', async () => {
    const { cookie } = await signedIn();
    const res = await request(app)
      .put('/api/users/me/avatar')
      .set('Cookie', cookie)
      .attach('picture', await image('jpeg'), 'me.jpg');
    expect(res.status).toBe(400);
  });

  it('rejects two photos at once', async () => {
    const { cookie } = await signedIn();
    const jpg = await image('jpeg');
    const res = await request(app)
      .put('/api/users/me/avatar')
      .set('Cookie', cookie)
      .attach('photo', jpg, 'a.jpg')
      .attach('photo', jpg, 'b.jpg');
    expect(res.status).toBe(400);
    expect(store.files.size).toBe(0);
  });
});

describe('DELETE /api/users/me/avatar', () => {
  it('removes the photo and the stored file', async () => {
    const store = fakeStorage();
    setStorage(store);
    const { user, cookie } = await signedIn();
    await upload(cookie, await image('jpeg'));

    const res = await request(app).delete('/api/users/me/avatar').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.user.avatarUrl).toBeUndefined();
    expect(store.files.size).toBe(0);
    const saved = await User.findById(user._id).select('+avatarKey');
    expect(saved.avatarKey).toBeUndefined();
  });
});

describe('image checks', () => {
  it('recognises JPG, PNG and WebP by their bytes', async () => {
    expect(sniffImageType(await image('jpeg'))).toBe('image/jpeg');
    expect(sniffImageType(await image('png'))).toBe('image/png');
    expect(sniffImageType(await image('webp'))).toBe('image/webp');
    expect(sniffImageType(Buffer.from('GIF89a......'))).toBeNull();
    expect(sniffImageType(Buffer.from('hi'))).toBeNull();
  });

  it('turns a tall photo into a square', async () => {
    const tall = await sharp({
      create: { width: 300, height: 900, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer();
    const meta = await sharp(await toAvatar(tall)).metadata();
    expect([meta.width, meta.height]).toEqual([512, 512]);
  });
});

describe('S3 storage driver (mocked client)', () => {
  it('puts the photo in the public bucket and returns its URL', async () => {
    const sent = [];
    const driver = s3Driver({
      client: { send: async (cmd) => sent.push(cmd) },
      bucket: 'ys-photos',
      region: 'ap-south-1',
    });
    const url = await driver.putPublic('avatars/abc/1.webp', Buffer.from('x'), 'image/webp');
    expect(url).toBe('https://ys-photos.s3.ap-south-1.amazonaws.com/avatars/abc/1.webp');
    expect(sent[0]).toBeInstanceOf(PutObjectCommand);
    expect(sent[0].input).toMatchObject({
      Bucket: 'ys-photos',
      Key: 'avatars/abc/1.webp',
      ContentType: 'image/webp',
    });

    await driver.deletePublic('avatars/abc/1.webp');
    expect(sent[1]).toBeInstanceOf(DeleteObjectCommand);
  });

  it('uses S3_PUBLIC_URL (for example CloudFront) when set', async () => {
    const driver = s3Driver({
      client: { send: async () => {} },
      bucket: 'b',
      region: 'r',
      publicUrl: 'https://cdn.example.com/',
    });
    expect(await driver.putPublic('avatars/a/b.webp', Buffer.from('x'))).toBe(
      'https://cdn.example.com/avatars/a/b.webp',
    );
  });

  it('refuses unsafe keys', async () => {
    const driver = s3Driver({ client: { send: async () => {} }, bucket: 'b', region: 'r' });
    await expect(driver.putPublic('../etc/passwd', Buffer.from('x'))).rejects.toThrow(/Unsafe/);
  });
});

describe('Cloudinary storage driver (mocked uploader)', () => {
  function fakeUploader() {
    const calls = { uploads: [], destroyed: [] };
    return {
      calls,
      upload_stream(options, done) {
        return {
          end(body) {
            calls.uploads.push({ options, body });
            done(null, {
              secure_url: `https://res.cloudinary.com/demo/image/upload/v1/${options.public_id}.webp`,
            });
          },
        };
      },
      async destroy(publicId, options) {
        calls.destroyed.push({ publicId, options });
      },
    };
  }

  it('uploads into the folder and returns the secure URL', async () => {
    const uploader = fakeUploader();
    const driver = cloudinaryDriver({ uploader, folder: 'ys-test' });
    const body = Buffer.from('x');
    const url = await driver.putPublic('avatars/abc/1.webp', body, 'image/webp');
    expect(url).toBe('https://res.cloudinary.com/demo/image/upload/v1/ys-test/avatars/abc/1.webp');
    expect(uploader.calls.uploads[0].options).toMatchObject({
      public_id: 'ys-test/avatars/abc/1',
      resource_type: 'image',
      overwrite: false,
    });
    expect(uploader.calls.uploads[0].body).toBe(body);

    await driver.deletePublic('avatars/abc/1.webp');
    expect(uploader.calls.destroyed[0]).toMatchObject({
      publicId: 'ys-test/avatars/abc/1',
      options: { resource_type: 'image', invalidate: true },
    });
  });

  it('passes upload errors on', async () => {
    const uploader = {
      upload_stream: (options, done) => ({ end: () => done(new Error('Invalid signature')) }),
    };
    const driver = cloudinaryDriver({ uploader });
    await expect(driver.putPublic('avatars/a/b.webp', Buffer.from('x'))).rejects.toThrow(
      /Invalid signature/,
    );
  });

  it('refuses unsafe keys', async () => {
    const driver = cloudinaryDriver({ uploader: fakeUploader() });
    await expect(driver.putPublic('../etc/passwd', Buffer.from('x'))).rejects.toThrow(/Unsafe/);
    await expect(driver.deletePublic('../etc/passwd')).rejects.toThrow(/Unsafe/);
  });

  it('needs CLOUDINARY_URL when no uploader is given', () => {
    const saved = process.env.CLOUDINARY_URL;
    delete process.env.CLOUDINARY_URL;
    try {
      expect(() => cloudinaryDriver()).toThrow(/CLOUDINARY_URL/);
    } finally {
      if (saved !== undefined) process.env.CLOUDINARY_URL = saved;
    }
  });
});

describe('local storage driver', () => {
  let dir;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'ys-uploads-'));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('writes, serves at /uploads and deletes', async () => {
    const driver = localDriver(dir);
    const url = await driver.putPublic('avatars/abc/1.webp', Buffer.from('pixels'));
    expect(url).toBe('/uploads/avatars/abc/1.webp');
    expect(await readFile(path.join(dir, 'avatars/abc/1.webp'), 'utf8')).toBe('pixels');
    await driver.deletePublic('avatars/abc/1.webp');
    await expect(stat(path.join(dir, 'avatars/abc/1.webp'))).rejects.toThrow();
  });

  it('the API serves locally stored photos with nosniff', async () => {
    const driver = localDriver(); // the folder the app serves
    const folder = `test${Date.now()}`;
    const key = `avatars/${folder}/1.webp`;
    const url = await driver.putPublic(key, await image('webp'));
    try {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('image/webp');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect((await request(app).get('/uploads/avatars/')).status).toBe(404);
    } finally {
      await rm(path.join(UPLOADS_DIR, 'avatars', folder), { recursive: true, force: true });
    }
  });

  it('refuses keys that leave the folder', async () => {
    await expect(localDriver(dir).putPublic('../x.webp', Buffer.from('x'))).rejects.toThrow();
  });
});
