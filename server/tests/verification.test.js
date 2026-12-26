import { jest } from '@jest/globals';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { prepareDocument, sniffDocumentType } from '../src/services/document.service.js';
import {
  cloudinaryPrivateDriver,
  localPrivateDriver,
  s3PrivateDriver,
  setPrivateStorage,
} from '../src/services/privateStorage.service.js';
import { setAuthCookie } from '../src/services/token.service.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(async () => {
  setPrivateStorage(undefined);
  await stopTestDB();
});

const app = createApp();

/** A private driver that keeps files in memory, like a mocked bucket. */
function fakePrivateStorage() {
  const files = new Map();
  return {
    files,
    failNextPut: false,
    async putPrivate(key, body, contentType) {
      if (this.failNextPut) throw new Error('bucket unavailable');
      files.set(key, { body, contentType });
    },
    async deletePrivate(key) {
      files.delete(key);
    },
    async signedUrl(key) {
      return `https://private.example.com/${key}?signed`;
    },
  };
}

const photo = (format = 'jpeg', extra = {}) =>
  sharp({ create: { width: 1200, height: 800, channels: 3, background: '#2c6e8f' } })
    [format](extra)
    .toBuffer();
const pdf = () =>
  Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << >>\n%%EOF\n');

async function signedIn(role = 'host', verification = {}) {
  const user = new User({
    name: 'Asha Gurung',
    email: `${role}-${Math.random().toString(36).slice(2)}@example.com`,
    country: 'Nepal',
    role,
    emailVerified: true,
    twoStep: role === 'traveller' ? {} : { enabled: true, method: 'email' },
    verification,
  });
  user.password = 'correct-horse-1';
  await user.save();
  let cookie;
  setAuthCookie({ cookie: (name, value) => (cookie = `${name}=${value}`) }, user);
  return { user, cookie };
}

const withKeys = (id) =>
  User.findById(id).select(
    '+verification.idDocKey +verification.idDocBackKey +verification.licenceDocKey',
  );

/** Files as { field: [buffer, filename, type] }, text fields as { field: value }. */
function submit(cookie, files, fields = {}) {
  let req = request(app).post('/api/verification').set('Cookie', cookie);
  for (const [field, value] of Object.entries(fields)) req = req.field(field, value);
  for (const [field, [buf, filename, contentType]] of Object.entries(files)) {
    req = req.attach(field, buf, { filename, contentType });
  }
  return req;
}

// Dates relative to today, so the tests keep passing in later years.
const inYears = (n) => `${new Date().getFullYear() + n}-03-31`;
const licenceFields = (over = {}) => ({
  licenceNo: 'TG-04417',
  licenceExpiry: inYears(2),
  ...over,
});

describe('POST /api/verification/id (US-019)', () => {
  let store;
  beforeEach(() => {
    store = fakePrivateStorage();
    setPrivateStorage(store);
  });

  it('stores the ID privately, saves only its key and sets the status to pending', async () => {
    const { user, cookie } = await signedIn('host');
    const res = await submit(cookie, { front: [await photo(), 'id.jpg', 'image/jpeg'] });

    expect(res.status).toBe(201);
    expect(res.body.user.verificationStatus).toBe('pending');
    expect(res.body.verification).toMatchObject({
      status: 'pending',
      idDocument: { front: true, back: false },
    });
    expect(res.body.verification.submittedAt).toBeTruthy();
    expect(res.text).not.toMatch(/iddocs\//); // keys never leave the server

    const [[key, saved]] = [...store.files];
    expect(key).toMatch(new RegExp(`^iddocs/${user.id}/[a-f0-9]{24}\\.jpg$`));
    expect(saved.contentType).toBe('image/jpeg');
    const found = await withKeys(user._id);
    expect(found.verification.idDocKey).toBe(key);
    expect(found.verification.status).toBe('pending');
  });

  it('accepts a PNG front and a PDF back', async () => {
    const { user, cookie } = await signedIn('guide');
    const res = await submit(
      cookie,
      {
        front: [await photo('png'), 'front.png', 'image/png'],
        back: [pdf(), 'back.pdf', 'application/pdf'],
        licence: [await photo(), 'licence.jpg', 'image/jpeg'],
      },
      licenceFields(),
    );
    expect(res.status).toBe(201);
    expect(res.body.verification.idDocument).toEqual({ front: true, back: true });
    const found = await withKeys(user._id);
    expect(found.verification.idDocKey).toMatch(/\.jpg$/);
    expect(found.verification.idDocBackKey).toMatch(/\.pdf$/);
    expect(store.files.get(found.verification.idDocBackKey).body.equals(pdf())).toBe(true);
  });

  it('removes EXIF data such as GPS location from photos', async () => {
    const { cookie } = await signedIn();
    const tagged = await sharp(await photo())
      .withExif({ IFD0: { Artist: 'Asha', Copyright: 'home address' } })
      .jpeg()
      .toBuffer();
    expect((await sharp(tagged).metadata()).exif).toBeDefined();
    await submit(cookie, { front: [tagged, 'id.jpg', 'image/jpeg'] });
    const [[, saved]] = [...store.files];
    expect((await sharp(saved.body).metadata()).exif).toBeUndefined();
  });

  it.each(['traveller', 'admin'])('refuses a %s with 403', async (role) => {
    const { cookie } = await signedIn(role);
    const res = await submit(cookie, { front: [await photo(), 'id.jpg', 'image/jpeg'] });
    expect(res.status).toBe(403);
    expect(store.files.size).toBe(0);
  });

  it('needs a signed-in user', async () => {
    const res = await request(app)
      .post('/api/verification')
      .attach('front', await photo(), 'id.jpg');
    expect(res.status).toBe(401);
  });

  it('rejects a wrong file type with 400 and leaves the status unchanged', async () => {
    const { user, cookie } = await signedIn();
    const gif = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#000' } })
      .gif()
      .toBuffer();
    const res = await submit(cookie, { front: [gif, 'id.gif', 'image/gif'] });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Upload a JPG, PNG or PDF');
    expect((await User.findById(user._id)).verification.status).toBe('none');
    expect(store.files.size).toBe(0);
  });

  it('rejects a file that only pretends to be a JPG', async () => {
    const { user, cookie } = await signedIn();
    const res = await submit(cookie, {
      front: [Buffer.from('<html><script>alert(1)</script></html>'), 'id.jpg', 'image/jpeg'],
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/couldn’t read that file/);
    expect((await User.findById(user._id)).verification.status).toBe('none');
  });

  it('rejects a file over 10 MB with 400 and leaves the status unchanged', async () => {
    const { user, cookie } = await signedIn();
    const big = Buffer.concat([pdf(), Buffer.alloc(10 * 1024 * 1024)]);
    const res = await submit(cookie, { front: [big, 'id.pdf', 'application/pdf'] });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Each document must be 10 MB or smaller');
    expect((await User.findById(user._id)).verification.status).toBe('none');
    expect(store.files.size).toBe(0);
  });

  it('stores nothing when the back is bad, even if the front is fine', async () => {
    const { cookie } = await signedIn();
    const res = await submit(cookie, {
      front: [await photo(), 'front.jpg', 'image/jpeg'],
      back: [Buffer.from('%PDF-1.4 cut off'), 'back.pdf', 'application/pdf'],
    });
    expect(res.status).toBe(400);
    expect(store.files.size).toBe(0);
  });

  it('asks for the front when it is missing', async () => {
    const { cookie } = await signedIn();
    const res = await submit(cookie, { back: [await photo(), 'back.jpg', 'image/jpeg'] });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: 'Upload the front of your ID',
      fields: { front: 'Upload the front of your ID' },
    });
  });

  it('rejects an unknown field and two fronts', async () => {
    const { cookie } = await signedIn();
    const jpg = await photo();
    const other = await submit(cookie, { passport: [jpg, 'p.jpg', 'image/jpeg'] });
    expect(other.status).toBe(400);
    const two = await request(app)
      .post('/api/verification')
      .set('Cookie', cookie)
      .attach('front', jpg, 'a.jpg')
      .attach('front', jpg, 'b.jpg');
    expect(two.status).toBe(400);
    expect(store.files.size).toBe(0);
  });

  it('blocks a second submission while one is pending', async () => {
    const { cookie } = await signedIn();
    const jpg = await photo();
    expect((await submit(cookie, { front: [jpg, 'id.jpg', 'image/jpeg'] })).status).toBe(201);
    const again = await submit(cookie, { front: [jpg, 'id.jpg', 'image/jpeg'] });
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('Your documents are already being reviewed');
    expect(store.files.size).toBe(1);
  });

  it('blocks a submission once verified', async () => {
    const { cookie } = await signedIn('host', { status: 'approved' });
    const res = await submit(cookie, { front: [await photo(), 'id.jpg', 'image/jpeg'] });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('You are already verified');
  });

  it('after a rejection, a new submission replaces the old documents and clears the reason', async () => {
    const { user, cookie } = await signedIn('host', {
      status: 'rejected',
      idDocKey: 'iddocs/old/front.jpg',
      idDocBackKey: 'iddocs/old/back.jpg',
      rejectionReason: 'Photo was blurry',
      reviewedAt: new Date('2026-12-04'),
    });
    store.files.set('iddocs/old/front.jpg', {});
    store.files.set('iddocs/old/back.jpg', {});

    const res = await submit(cookie, { front: [await photo(), 'id.jpg', 'image/jpeg'] });
    expect(res.status).toBe(201);
    expect(res.body.verification).toMatchObject({
      status: 'pending',
      rejectionReason: null,
      reviewedAt: null,
      idDocument: { front: true, back: false },
    });
    expect([...store.files.keys()]).toEqual([expect.stringMatching(`^iddocs/${user.id}/`)]);
    const found = await withKeys(user._id);
    expect(found.verification.idDocBackKey).toBeUndefined();
    expect(found.verification.rejectionReason).toBeUndefined();
  });

  it('allows 10 uploads an hour per account', async () => {
    const { cookie } = await signedIn('host', { status: 'approved' }); // each try answers 409
    const jpg = await photo();
    for (let i = 0; i < 10; i += 1) {
      expect((await submit(cookie, { front: [jpg, 'id.jpg', 'image/jpeg'] })).status).toBe(409);
    }
    const res = await submit(cookie, { front: [jpg, 'id.jpg', 'image/jpeg'] });
    expect(res.status).toBe(429);
    expect(res.body.error).toBe('Too many uploads. Please try again later.');
    const other = await signedIn('host');
    expect((await submit(other.cookie, { front: [jpg, 'id.jpg', 'image/jpeg'] })).status).toBe(201);
  });

  it('answers 500 and keeps the status when storage fails', async () => {
    const { user, cookie } = await signedIn();
    store.failNextPut = true;
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await submit(cookie, { front: [await photo(), 'id.jpg', 'image/jpeg'] });
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect((await User.findById(user._id)).verification.status).toBe('none');
  });
});

describe('POST /api/verification: trekking guide licence (US-020)', () => {
  let store;
  beforeEach(() => {
    store = fakePrivateStorage();
    setPrivateStorage(store);
  });

  const guideFiles = async () => ({
    front: [await photo(), 'id.jpg', 'image/jpeg'],
    licence: [await photo('png'), 'licence.png', 'image/png'],
  });

  it('saves the licence number, expiry and photo, and sets the status to pending', async () => {
    const { user, cookie } = await signedIn('guide');
    const expiry = inYears(2);
    const res = await submit(
      cookie,
      await guideFiles(),
      licenceFields({ licenceNo: ' TG-04417 ' }),
    );

    expect(res.status).toBe(201);
    expect(res.body.verification).toMatchObject({
      status: 'pending',
      licence: { number: 'TG-04417', expiry, document: true },
    });
    expect(res.text).not.toMatch(/licences\//);

    const found = await withKeys(user._id);
    expect(found.verification.status).toBe('pending');
    expect(found.verification.licenceNo).toBe('TG-04417');
    expect(found.verification.licenceExpiry.toISOString()).toBe(`${expiry}T00:00:00.000Z`);
    expect(found.verification.licenceDocKey).toMatch(
      new RegExp(`^licences/${user.id}/[a-f0-9]{24}\\.jpg$`),
    );
    expect(store.files.has(found.verification.licenceDocKey)).toBe(true);
    expect(store.files.size).toBe(2);
  });

  it('refuses an expired licence with 400 and stores nothing', async () => {
    const { user, cookie } = await signedIn('guide');
    const res = await submit(
      cookie,
      await guideFiles(),
      licenceFields({ licenceExpiry: `${new Date().getFullYear() - 1}-12-31` }),
    );
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: 'Licence has expired',
      fields: { licenceExpiry: 'Licence has expired' },
    });
    expect(store.files.size).toBe(0);
    expect((await User.findById(user._id)).verification.status).toBe('none');
  });

  it('accepts a licence that expires today in Nepal', async () => {
    const { nepalToday } = await import('../src/validators/verification.validators.js');
    const { cookie } = await signedIn('guide');
    const res = await submit(
      cookie,
      await guideFiles(),
      licenceFields({ licenceExpiry: nepalToday() }),
    );
    expect(res.status).toBe(201);
  });

  it.each([
    [{ licenceNo: '' }, 'licenceNo', 'Enter your licence number'],
    [{ licenceNo: 'TG<script>' }, 'licenceNo', /as printed/],
    [{ licenceExpiry: '' }, 'licenceExpiry', 'Enter the expiry date'],
    [{ licenceExpiry: '31/03/2028' }, 'licenceExpiry', 'Enter the expiry date as a date'],
    [{ licenceExpiry: '2028-02-30' }, 'licenceExpiry', 'Enter the expiry date as a date'],
    [{ licenceExpiry: inYears(25) }, 'licenceExpiry', 'Check the expiry date'],
  ])('checks the licence details: %j', async (over, field, message) => {
    const { cookie } = await signedIn('guide');
    const res = await submit(cookie, await guideFiles(), licenceFields(over));
    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toEqual(
      message instanceof RegExp ? expect.stringMatching(message) : message,
    );
    expect(store.files.size).toBe(0);
  });

  it('asks a guide for the licence details and photo', async () => {
    const { cookie } = await signedIn('guide');
    const noDetails = await submit(cookie, await guideFiles());
    expect(noDetails.status).toBe(400);
    expect(noDetails.body.fields).toMatchObject({
      licenceNo: 'Enter your licence number',
      licenceExpiry: 'Enter the expiry date',
    });

    const noPhoto = await submit(
      cookie,
      { front: [await photo(), 'id.jpg', 'image/jpeg'] },
      licenceFields(),
    );
    expect(noPhoto.status).toBe(400);
    expect(noPhoto.body).toMatchObject({
      error: 'Upload a photo of your licence',
      fields: { licence: 'Upload a photo of your licence' },
    });
    expect(store.files.size).toBe(0);
  });

  it('refuses licence details or a licence photo from a host', async () => {
    const { user, cookie } = await signedIn('host');
    const jpg = await photo();
    const withFields = await submit(
      cookie,
      { front: [jpg, 'id.jpg', 'image/jpeg'] },
      licenceFields(),
    );
    expect(withFields.status).toBe(400);
    expect(withFields.body.error).toBe('Only trekking guides add a licence');

    const withPhoto = await submit(cookie, {
      front: [jpg, 'id.jpg', 'image/jpeg'],
      licence: [jpg, 'licence.jpg', 'image/jpeg'],
    });
    expect(withPhoto.status).toBe(400);
    expect(withPhoto.body.error).toBe('Only trekking guides add a licence');
    expect(store.files.size).toBe(0);
    expect((await User.findById(user._id)).verification.status).toBe('none');
  });

  it('after a rejection, replaces only the licence photo and keeps the ID', async () => {
    const { user, cookie } = await signedIn('guide', {
      status: 'rejected',
      idDocKey: 'iddocs/old/front.jpg',
      idDocBackKey: 'iddocs/old/back.jpg',
      licenceDocKey: 'licences/old/licence.jpg',
      licenceNo: 'TG-04417',
      licenceExpiry: new Date(`${inYears(2)}T00:00:00Z`),
      rejectionReason: 'The licence photo is blurry.',
    });
    for (const key of ['iddocs/old/front.jpg', 'iddocs/old/back.jpg', 'licences/old/licence.jpg']) {
      store.files.set(key, {});
    }

    const res = await submit(
      cookie,
      { licence: [await photo(), 'licence.jpg', 'image/jpeg'] },
      licenceFields(),
    );
    expect(res.status).toBe(201);
    expect(res.body.verification).toMatchObject({
      status: 'pending',
      rejectionReason: null,
      idDocument: { front: true, back: true },
      licence: { document: true },
    });
    const found = await withKeys(user._id);
    expect(found.verification.idDocKey).toBe('iddocs/old/front.jpg');
    expect(found.verification.idDocBackKey).toBe('iddocs/old/back.jpg');
    expect(found.verification.licenceDocKey).toMatch(new RegExp(`^licences/${user.id}/`));
    expect(store.files.has('licences/old/licence.jpg')).toBe(false);
    expect(store.files.has('iddocs/old/front.jpg')).toBe(true);
  });

  it('after a rejection, accepts a corrected licence number on its own', async () => {
    const { user, cookie } = await signedIn('guide', {
      status: 'rejected',
      idDocKey: 'iddocs/old/front.jpg',
      licenceDocKey: 'licences/old/licence.jpg',
      licenceNo: 'TG-0441',
      licenceExpiry: new Date(`${inYears(2)}T00:00:00Z`),
    });
    const res = await submit(cookie, {}, licenceFields({ licenceNo: 'TG-04417' }));
    expect(res.status).toBe(201);
    const found = await withKeys(user._id);
    expect(found.verification.licenceNo).toBe('TG-04417');
    expect(found.verification.licenceDocKey).toBe('licences/old/licence.jpg');
  });

  it('after a rejection, refuses a request that changes nothing', async () => {
    const { cookie } = await signedIn('guide', {
      status: 'rejected',
      idDocKey: 'iddocs/old/front.jpg',
      licenceDocKey: 'licences/old/licence.jpg',
      licenceNo: 'TG-04417',
      licenceExpiry: new Date(`${inYears(2)}T00:00:00Z`),
    });
    const res = await submit(cookie, {}, licenceFields());
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Upload the document our team asked for/);
  });

  it('does not let a host resend nothing after a rejection', async () => {
    const { cookie } = await signedIn('host', {
      status: 'rejected',
      idDocKey: 'iddocs/old/front.jpg',
    });
    const res = await submit(cookie, {});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Upload the document our team asked for/);
  });
});

describe('renewing a licence (US-028)', () => {
  let store;
  beforeEach(() => {
    store = fakePrivateStorage();
    setPrivateStorage(store);
  });

  const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const approvedGuide = (days, over = {}) => {
    const expiry = new Date(`${inDays(days)}T00:00:00Z`);
    store.files.set('licences/old/licence.jpg', {});
    return signedIn('guide', {
      status: 'approved',
      idDocKey: 'iddocs/old/front.jpg',
      licenceDocKey: 'licences/old/licence.jpg',
      licenceNo: 'TG-04417',
      licenceExpiry: expiry,
      approvedLicenceExpiry: expiry,
      ...over,
    });
  };
  const newPhoto = async () => ({ licence: [await photo(), 'new.jpg', 'image/jpeg'] });
  const mine = async (cookie) =>
    (await request(app).get('/api/verification/me').set('Cookie', cookie)).body.verification;

  it('tells the guide when the licence is expiring or has expired', async () => {
    const soon = await mine((await approvedGuide(20)).cookie);
    expect(soon).toMatchObject({ canRenew: true, licence: { state: 'expiring' } });
    expect([19, 20]).toContain(soon.licence.daysLeft); // Nepal may already be on the next day
    expect(await mine((await approvedGuide(-5)).cookie)).toMatchObject({
      canRenew: true,
      licence: { state: 'expired' },
    });
    expect(await mine((await approvedGuide(200)).cookie)).toMatchObject({
      canRenew: false,
      licence: { state: 'valid' },
    });
  });

  it('takes a renewed licence, keeping the ID and the approved expiry', async () => {
    const { user, cookie } = await approvedGuide(20);
    const res = await submit(cookie, await newPhoto(), licenceFields());
    expect(res.status).toBe(201);
    const { verification: v } = await withKeys(user._id);
    expect(v.status).toBe('pending');
    expect(v.idDocKey).toBe('iddocs/old/front.jpg');
    expect(v.licenceDocKey).not.toBe('licences/old/licence.jpg');
    expect(v.licenceExpiry.toISOString()).toMatch(inYears(2));
    expect(v.approvedLicenceExpiry.toISOString()).toMatch(inDays(20));
    expect((await submit(cookie, await newPhoto(), licenceFields())).status).toBe(409);
  });

  it('works after the licence has expired too', async () => {
    const { cookie } = await approvedGuide(-5);
    expect((await submit(cookie, await newPhoto(), licenceFields())).status).toBe(201);
  });

  it('refuses a renewal more than 30 days early', async () => {
    const { cookie } = await approvedGuide(200);
    const res = await submit(cookie, await newPhoto(), licenceFields());
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('You are already verified');
  });

  it('needs the new photo, a later expiry date and no new ID', async () => {
    const { user, cookie } = await approvedGuide(20);
    const noPhoto = await submit(cookie, {}, licenceFields());
    expect(noPhoto.status).toBe(400);
    expect(noPhoto.body.fields.licence).toBe('Upload a photo of your renewed licence');

    const sameDate = await submit(
      cookie,
      await newPhoto(),
      licenceFields({ licenceExpiry: inDays(20) }),
    );
    expect(sameDate.status).toBe(400);
    expect(sameDate.body.fields.licenceExpiry).toMatch(/renewed licence/);

    const newId = await submit(
      cookie,
      { ...(await newPhoto()), front: [await photo(), 'id.jpg', 'image/jpeg'] },
      licenceFields(),
    );
    expect(newId.status).toBe(400);
    expect(newId.body.error).toMatch(/ID is already checked/);
    expect((await User.findById(user._id)).verification.status).toBe('approved');
    expect(store.files.has('licences/old/licence.jpg')).toBe(true);
  });
});

describe('GET /api/verification/me', () => {
  it('shows the status and rejection reason, never the keys', async () => {
    setPrivateStorage(fakePrivateStorage());
    const { cookie } = await signedIn('guide', {
      status: 'rejected',
      idDocKey: 'iddocs/a/front.jpg',
      rejectionReason: 'Name is hard to read',
      licenceNo: 'TG-04417',
      licenceExpiry: new Date('2028-03-31T00:00:00Z'),
      licenceDocKey: 'licences/a/licence.jpg',
    });
    const res = await request(app).get('/api/verification/me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.verification).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Name is hard to read',
      idDocument: { front: true, back: false },
      licence: { number: 'TG-04417', expiry: '2028-03-31', document: true },
    });
    expect(res.text).not.toMatch(/iddocs|licences\//);
  });

  it('has no licence for a host', async () => {
    const { cookie } = await signedIn('host');
    const res = await request(app).get('/api/verification/me').set('Cookie', cookie);
    expect(res.body.verification.licence).toBeNull();
  });

  it('is for hosts and guides only', async () => {
    const { cookie } = await signedIn('traveller');
    expect((await request(app).get('/api/verification/me').set('Cookie', cookie)).status).toBe(403);
  });
});

describe('document checks', () => {
  it('recognises JPG, PNG and PDF by their bytes', async () => {
    expect(sniffDocumentType(await photo('jpeg'))).toBe('image/jpeg');
    expect(sniffDocumentType(await photo('png'))).toBe('image/png');
    expect(sniffDocumentType(pdf())).toBe('application/pdf');
    expect(sniffDocumentType(await photo('webp'))).toBeNull();
    expect(sniffDocumentType(Buffer.from('hi'))).toBeNull();
  });

  it('keeps large photos readable but no bigger than 2400 px', async () => {
    const huge = await sharp({
      create: { width: 4000, height: 3000, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer();
    const doc = await prepareDocument(huge);
    const meta = await sharp(doc.body).metadata();
    expect(doc).toMatchObject({ ext: 'jpg', contentType: 'image/jpeg' });
    expect([meta.width, meta.height]).toEqual([2400, 1800]);
  });

  it('refuses a broken image', async () => {
    const broken = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]);
    await expect(prepareDocument(broken)).rejects.toMatchObject({ status: 400 });
  });
});

describe('local private storage and signed links', () => {
  let dir;
  let driver;
  let now;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'ys-private-'));
    now = Date.parse('2026-12-14T10:00:00Z');
    driver = localPrivateDriver({ dir, now: () => now });
    setPrivateStorage(driver);
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  const linkParts = (url) => Object.fromEntries(new URL(url, 'http://x').searchParams);

  it('opens a document through a signed link', async () => {
    await driver.putPrivate('iddocs/abc/1.pdf', pdf());
    const url = await driver.signedUrl('iddocs/abc/1.pdf');
    const res = await request(app).get(url);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('denies access without a signature, with a wrong one, or for another file', async () => {
    await driver.putPrivate('iddocs/abc/1.pdf', pdf());
    await driver.putPrivate('iddocs/abc/2.pdf', pdf());
    const { exp, sig } = linkParts(await driver.signedUrl('iddocs/abc/1.pdf'));
    const get = (query) => request(app).get('/api/private-files').query(query);

    expect((await get({ key: 'iddocs/abc/1.pdf' })).status).toBe(403);
    expect((await get({ key: 'iddocs/abc/1.pdf', exp, sig: 'x'.repeat(43) })).status).toBe(403);
    expect((await get({ key: 'iddocs/abc/2.pdf', exp, sig })).status).toBe(403);
    expect((await get({ key: 'iddocs/abc/1.pdf', exp: Number(exp) + 600, sig })).status).toBe(403);
    expect((await get({ key: '../../.env', exp, sig })).status).toBe(403);
  });

  it('denies access once the link has expired (after 5 minutes)', async () => {
    await driver.putPrivate('iddocs/abc/1.jpg', await photo());
    const url = await driver.signedUrl('iddocs/abc/1.jpg');
    now += 4 * 60 * 1000;
    expect((await request(app).get(url)).status).toBe(200);
    now += 2 * 60 * 1000;
    const res = await request(app).get(url);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('This link is not valid or has expired');
  });

  it('is not served from the public uploads folder', async () => {
    await driver.putPrivate('iddocs/abc/1.jpg', await photo());
    expect((await request(app).get('/uploads/iddocs/abc/1.jpg')).status).toBe(404);
  });

  it('deletes files and refuses unsafe keys', async () => {
    await driver.putPrivate('iddocs/abc/1.jpg', Buffer.from('x'));
    await driver.deletePrivate('iddocs/abc/1.jpg');
    await expect(stat(path.join(dir, 'iddocs/abc/1.jpg'))).rejects.toThrow();
    await expect(driver.putPrivate('../x.jpg', Buffer.from('x'))).rejects.toThrow(/Unsafe/);
  });
});

describe('S3 private driver (mocked client)', () => {
  it('stores with server-side encryption and signs 5-minute links', async () => {
    const sent = [];
    const presigned = [];
    const client = { send: async (cmd) => sent.push(cmd) };
    const driver = s3PrivateDriver({
      client,
      bucket: 'ys-private',
      presign: async (c, cmd, opts) => {
        presigned.push({ c, cmd, opts });
        return 'https://ys-private.s3.amazonaws.com/iddocs/a/1.jpg?X-Amz-Signature=abc';
      },
    });

    await driver.putPrivate('iddocs/a/1.jpg', Buffer.from('x'), 'image/jpeg');
    expect(sent[0]).toBeInstanceOf(PutObjectCommand);
    expect(sent[0].input).toMatchObject({
      Bucket: 'ys-private',
      Key: 'iddocs/a/1.jpg',
      ContentType: 'image/jpeg',
      ServerSideEncryption: 'AES256',
    });

    const url = await driver.signedUrl('iddocs/a/1.jpg');
    expect(url).toContain('X-Amz-Signature');
    expect(presigned[0].c).toBe(client);
    expect(presigned[0].cmd).toBeInstanceOf(GetObjectCommand);
    expect(presigned[0].cmd.input).toEqual({ Bucket: 'ys-private', Key: 'iddocs/a/1.jpg' });
    expect(presigned[0].opts).toEqual({ expiresIn: 300 });

    await driver.deletePrivate('iddocs/a/1.jpg');
    expect(sent[1]).toBeInstanceOf(DeleteObjectCommand);
  });

  it('needs S3_PRIVATE_BUCKET and refuses unsafe keys', async () => {
    expect(() => s3PrivateDriver({ client: {}, bucket: '' })).toThrow(/S3_PRIVATE_BUCKET/);
    const driver = s3PrivateDriver({ client: { send: async () => {} }, bucket: 'b' });
    await expect(driver.putPrivate('../a.jpg', Buffer.from('x'))).rejects.toThrow(/Unsafe/);
  });
});

describe('Cloudinary private driver (mocked API)', () => {
  function fakeApi() {
    const calls = { uploads: [], destroyed: [], links: [] };
    return {
      calls,
      uploader: {
        upload_stream(options, done) {
          return {
            end(body) {
              calls.uploads.push({ options, body });
              done(null, { public_id: options.public_id });
            },
          };
        },
        async destroy(publicId, options) {
          calls.destroyed.push({ publicId, options });
        },
      },
      utils: {
        private_download_url(publicId, format, options) {
          calls.links.push({ publicId, format, options });
          return `https://api.cloudinary.com/v1_1/demo/image/download?public_id=${publicId}`;
        },
      },
    };
  }

  it('uploads as authenticated (no public URL) and signs expiring links', async () => {
    const api = fakeApi();
    const now = Date.parse('2026-12-14T10:00:00Z');
    const driver = cloudinaryPrivateDriver({ api, folder: 'ys-test', now: () => now });

    await driver.putPrivate('iddocs/a/1.pdf', Buffer.from('%PDF'));
    expect(api.calls.uploads[0].options).toMatchObject({
      public_id: 'ys-test/private/iddocs/a/1',
      type: 'authenticated',
      resource_type: 'image',
      overwrite: false,
    });

    await driver.signedUrl('iddocs/a/1.pdf');
    expect(api.calls.links[0]).toEqual({
      publicId: 'ys-test/private/iddocs/a/1',
      format: 'pdf',
      options: { type: 'authenticated', resource_type: 'image', expires_at: now / 1000 + 300 },
    });

    await driver.deletePrivate('iddocs/a/1.pdf');
    expect(api.calls.destroyed[0]).toMatchObject({
      publicId: 'ys-test/private/iddocs/a/1',
      options: { type: 'authenticated', invalidate: true },
    });
  });

  it('passes upload errors on and refuses unsafe keys', async () => {
    const api = fakeApi();
    api.uploader.upload_stream = (o, done) => ({ end: () => done(new Error('Invalid signature')) });
    const driver = cloudinaryPrivateDriver({ api });
    await expect(driver.putPrivate('iddocs/a/1.jpg', Buffer.from('x'))).rejects.toThrow(
      /Invalid signature/,
    );
    await expect(driver.signedUrl('../a.jpg')).rejects.toThrow(/Unsafe/);
  });
});
