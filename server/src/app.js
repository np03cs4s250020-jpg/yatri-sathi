import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import healthRoutes from './routes/health.routes.js';
import { createAuthRouter } from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import userRoutes from './routes/users.routes.js';
import hostRoutes from './routes/hosts.routes.js';
import verificationRoutes from './routes/verification.routes.js';
import privateFileRoutes from './routes/privateFiles.routes.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';
import { UPLOADS_DIR, UPLOADS_ROUTE } from './services/storage.service.js';
import { PRIVATE_FILES_ROUTE, privateDriverName } from './services/privateStorage.service.js';
import { EMAIL_ASSETS_ROUTE } from './services/email.service.js';

const EMAIL_ASSETS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'assets/email');

const DEFAULT_CLIENT_DIST = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../client/dist',
);

/**
 * clientDist: folder with the React build to serve from this server, so the site and the API
 * share one domain (the auth cookie is SameSite=Lax). Turned on with SERVE_CLIENT=true; in
 * development Vite serves the client instead.
 */
export function createApp({
  clientDist = process.env.SERVE_CLIENT === 'true' ? DEFAULT_CLIENT_DIST : null,
} = {}) {
  const app = express();
  app.set('trust proxy', 1); // behind Nginx in production; needed for correct client IPs
  app.disable('x-powered-by');

  app.use(
    cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Photos stored on this server (STORAGE_DRIVER=local). S3 and Cloudinary serve their own URLs.
  if ((process.env.STORAGE_DRIVER || 'local') === 'local') {
    app.use(
      UPLOADS_ROUTE,
      express.static(UPLOADS_DIR, {
        index: false,
        dotfiles: 'deny',
        maxAge: '365d', // every upload gets a new file name
        immutable: true,
        setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
      }),
    );
  }

  // Images linked from emails (the Sathi logo), for senders that can't attach them inline.
  app.use(EMAIL_ASSETS_ROUTE, express.static(EMAIL_ASSETS_DIR, { index: false, maxAge: '7d' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', createAuthRouter());
  app.use('/api/admin', adminRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/hosts', hostRoutes);
  app.use('/api/verification', verificationRoutes);
  // Signed, expiring links to private documents when they are stored on this server.
  if (privateDriverName() === 'local') app.use(PRIVATE_FILES_ROUTE, privateFileRoutes);

  if (clientDist) serveClient(app, clientDist);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

function serveClient(app, dir) {
  // Vite puts hashed files in /assets, so they can be cached for good.
  app.use(
    '/assets',
    express.static(path.join(dir, 'assets'), { index: false, maxAge: '365d', immutable: true }),
  );
  app.use(express.static(dir, { index: false, maxAge: '1h' }));

  // Any other page address is a React Router route: send index.html (never cached, so a new
  // deploy shows up straight away). API paths and missing files still get the JSON 404.
  app.use((req, res, next) => {
    const isPage =
      (req.method === 'GET' || req.method === 'HEAD') &&
      !/^\/(api|uploads)(\/|$)/.test(req.path) &&
      !path.extname(req.path);
    if (!isPage) return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(dir, 'index.html'));
  });
}
