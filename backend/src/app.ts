/**
 * app.ts — Express application factory (no server.listen).
 * Imported by tests so we can test routes without starting a real port.
 */
import express, { Express } from 'express';
import cors from 'cors';
import { verifyFirebaseToken, verifyAdminRole, errorHandler } from './middleware/auth';
import usersRouter from './routes/users';
import videosRouter from './routes/videos';
import analyticsRouter from './routes/analytics';
import questionnairesRouter from './routes/questionnaires';
import notificationsRouter from './routes/notifications';

export function createApp(adminUids: string[] = []): Express {
  const app: Express = express();

  app.use(express.json());
  app.use(
    cors({
      origin: (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(','),
      credentials: true,
    })
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/auth/verify', verifyFirebaseToken, verifyAdminRole(adminUids), (_req, res) => {
    res.json({ authorized: true });
  });

  app.use('/api/users', verifyFirebaseToken, verifyAdminRole(adminUids), usersRouter);
  app.use('/api/videos', verifyFirebaseToken, verifyAdminRole(adminUids), videosRouter);
  app.use('/api/analytics', verifyFirebaseToken, verifyAdminRole(adminUids), analyticsRouter);
  app.use('/api/questionnaires', verifyFirebaseToken, verifyAdminRole(adminUids), questionnairesRouter);
  app.use('/api/notifications', verifyFirebaseToken, verifyAdminRole(adminUids), notificationsRouter);

  app.use(errorHandler);

  return app;
}
