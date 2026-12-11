import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import healthRoutes from './routes/health.routes.js';
import { createAuthRouter } from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import userRoutes from './routes/users.routes.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';
import { UPLOADS_DIR, UPLOADS_ROUTE } from './services/storage.service.js';

export function createApp() {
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

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', createAuthRouter());
  app.use('/api/admin', adminRoutes);
  app.use('/api/users', userRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
