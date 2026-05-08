import express, { Express } from 'express';
import cors from 'cors';
import * as admin from 'firebase-admin';
import dotenv from 'dotenv';
import { verifyFirebaseToken, verifyAdminRole, errorHandler } from './middleware/auth';
import usersRouter from './routes/users';
import videosRouter from './routes/videos';
import analyticsRouter from './routes/analytics';
import questionnairesRouter from './routes/questionnaires';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3001;

// ============= FIREBASE INITIALIZATION =============
const firebaseConfig = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
};

if (!firebaseConfig.projectId || !firebaseConfig.clientEmail || !firebaseConfig.privateKey) {
  console.error('Firebase credentials not found in environment variables');
  process.exit(1);
}

try {
  admin.initializeApp({
    credential: admin.credential.cert(firebaseConfig as any),
    databaseURL: `https://${firebaseConfig.projectId}.firebaseio.com`,
  });
  console.log('Firebase initialized successfully');
} catch (error: any) {
  if (error.code !== 'app/duplicate-app') {
    console.error('Firebase initialization error:', error.message);
  }
}

// ============= MIDDLEWARE =============
app.use(express.json());
app.use(
  cors({
    origin: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173').split(','),
    credentials: true,
  })
);

// Static route to check if server is alive
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============= ROUTES =============
// Admin routes (require authentication and admin role)
const adminUids = (process.env.ADMIN_UIDS || '').split(',').filter(Boolean);

// Lightweight endpoint to verify admin access from the frontend
app.get('/api/auth/verify', verifyFirebaseToken, verifyAdminRole(adminUids), (_req, res) => {
  res.json({ authorized: true });
});

app.use('/api/users', verifyFirebaseToken, verifyAdminRole(adminUids), usersRouter);
app.use('/api/videos', verifyFirebaseToken, verifyAdminRole(adminUids), videosRouter);
app.use('/api/analytics', verifyFirebaseToken, verifyAdminRole(adminUids), analyticsRouter);
app.use('/api/questionnaires', verifyFirebaseToken, verifyAdminRole(adminUids), questionnairesRouter);

// ============= ERROR HANDLING =============
app.use(errorHandler);

// ============= SERVER START =============
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`CORS: ${(process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173').split(',').join(', ')}`);
  console.log(`Admin UIDs: ${adminUids.length > 0 ? adminUids.join(', ') : 'None configured'}`);
});
