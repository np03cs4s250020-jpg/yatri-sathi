import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { seedAdmin } from '../src/services/admin-seed.service.js';
import { startTestDB, stopTestDB, clearTestDB } from './setup-db.js';
import { validTraveller } from './helpers.js';

beforeAll(startTestDB);
afterEach(clearTestDB);
afterAll(stopTestDB);

const creds = { email: 'Admin@YatriSathi.test', password: 'a-very-long-password' };

describe('seedAdmin', () => {
  it('creates exactly one admin, who signs in with a password and an emailed code', async () => {
    const { created } = await seedAdmin(creds);
    expect(created).toBe(true);
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);

    const res = await request(createApp())
      .post('/api/auth/login')
      .send({ email: 'admin@yatrisathi.test', password: creds.password });
    expect(res.status).toBe(200);
    expect(res.body.twoStep).toMatchObject({ purpose: 'login', method: 'email' });
  });

  it('running it again updates the same admin instead of adding another', async () => {
    await seedAdmin(creds);
    const { created } = await seedAdmin({ ...creds, password: 'a-new-long-password' });
    expect(created).toBe(false);
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
    const admin = await User.findOne({ role: 'admin' }).select('+passwordHash');
    expect(await admin.checkPassword('a-new-long-password')).toBe(true);
  });

  it.each([
    [{}, /Set ADMIN_EMAIL and ADMIN_PASSWORD/],
    [{ email: 'a@b.test', password: 'short' }, /at least 12 characters/],
  ])('refuses incomplete or weak settings', async (input, message) => {
    await expect(seedAdmin(input)).rejects.toThrow(message);
    expect(await User.countDocuments()).toBe(0);
  });

  it('will not turn an existing public account into an admin', async () => {
    await request(createApp()).post('/api/auth/register').send(validTraveller);
    await expect(seedAdmin({ ...creds, email: validTraveller.email })).rejects.toThrow(
      /already belongs to a traveller account/,
    );
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);
  });

  it('will not create a second admin', async () => {
    await seedAdmin(creds);
    await expect(seedAdmin({ ...creds, email: 'other@yatrisathi.test' })).rejects.toThrow(
      /Another admin account already exists/,
    );
    expect(await User.countDocuments({ role: 'admin' })).toBe(1);
  });
});

describe('public sign-up', () => {
  it('can never create an admin', async () => {
    const res = await request(createApp())
      .post('/api/auth/register')
      .send({ ...validTraveller, role: 'admin' });
    expect(res.status).toBe(400);
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);
  });
});
