import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

let dir;
let app;

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'ys-dist-'));
  await mkdir(path.join(dir, 'assets'));
  await writeFile(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  await writeFile(path.join(dir, 'assets', 'index-abc123.js'), 'console.log(1)');
  await writeFile(path.join(dir, 'favicon.svg'), '<svg></svg>');
  app = createApp({ clientDist: dir });
});

afterAll(() => rm(dir, { recursive: true, force: true }));

describe('serving the React build', () => {
  it('sends index.html for the home page and React Router routes, uncached', async () => {
    for (const url of ['/', '/login', '/profile/edit']) {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.text).toContain('id="root"');
      expect(res.headers['cache-control']).toBe('no-cache');
    }
  });

  it('caches hashed assets for a year', async () => {
    const res = await request(app).get('/assets/index-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toMatch(/max-age=31536000.*immutable/);
  });

  it('serves other files from the build folder', async () => {
    const res = await request(app).get('/favicon.svg');
    expect(res.status).toBe(200);
  });

  it('keeps JSON 404s for unknown API paths and missing files', async () => {
    const api = await request(app).get('/api/nope');
    expect(api.status).toBe(404);
    expect(api.body.error).toMatch(/Not found/);

    const file = await request(app).get('/assets/missing.js');
    expect(file.status).toBe(404);
  });

  it('still answers API routes', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  it('does not serve the client unless asked', async () => {
    const res = await request(createApp({ clientDist: null })).get('/login');
    expect(res.status).toBe(404);
  });
});
