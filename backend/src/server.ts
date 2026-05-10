import express, { Express } from 'express';
import cors from 'cors';
import * as admin from 'firebase-admin';
import cron from 'node-cron';
import dotenv from 'dotenv';
import { verifyFirebaseToken, verifyAdminRole, errorHandler } from './middleware/auth';
import usersRouter from './routes/users';
import videosRouter from './routes/videos';
import analyticsRouter from './routes/analytics';
import questionnairesRouter from './routes/questionnaires';
import notificationsRouter, { dispatchFcm } from './routes/notifications';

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
app.use('/api/notifications', verifyFirebaseToken, verifyAdminRole(adminUids), notificationsRouter);

// ============= ERROR HANDLING =============
app.use(errorHandler);

// ============= SERVER START =============
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`CORS: ${(process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173').split(',').join(', ')}`);
  console.log(`Admin UIDs: ${adminUids.length > 0 ? adminUids.join(', ') : 'None configured'}`);
});

// ============= SCHEDULED NOTIFICATION DISPATCHER =============
// Runs every minute, picks up any campaign that is due, fires it,
// then marks it as 'sent' so it never fires twice.
cron.schedule('* * * * *', async () => {
  try {
    const now = admin.firestore.Timestamp.now();
    const snap = await admin
      .firestore()
      .collection('notification_campaigns')
      .where('status', '==', 'scheduled')
      .get();

    const due = snap.docs.filter(d => {
      const scheduledAt = d.data().scheduledAt as admin.firestore.Timestamp | undefined;
      return scheduledAt && scheduledAt.toMillis() <= now.toMillis();
    });

    if (due.length === 0) return;

    console.log(`[Scheduler] ${due.length} campaign(s) due — dispatching…`);

    for (const doc of due) {
      const { title, body, target, userId, recurrence, scheduledAt } = doc.data();
      try {
        const messageId = await dispatchFcm(title, body, target, userId ?? undefined);

        if (recurrence === 'daily' || recurrence === 'weekly') {
          // Keep the campaign alive by advancing scheduledAt to the next occurrence
          const base: Date = scheduledAt?.toDate?.() ?? new Date();
          const next = new Date(base);
          if (recurrence === 'daily') {
            next.setDate(next.getDate() + 1);
          } else {
            next.setDate(next.getDate() + 7);
          }
          await doc.ref.update({
            messageId,
            scheduledAt: admin.firestore.Timestamp.fromDate(next),
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            // status stays 'scheduled' so cron picks it up again
          });
          console.log(`[Scheduler] Sent recurring(${recurrence}) campaign ${doc.id}: ${title} — next at ${next.toISOString()}`);
        } else {
          await doc.ref.update({
            status: 'sent',
            messageId,
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          console.log(`[Scheduler] Sent campaign ${doc.id}: ${title}`);
        }
      } catch (err: any) {
        await doc.ref.update({ status: 'failed', errorMessage: err.message });
        console.error(`[Scheduler] Failed campaign ${doc.id}:`, err.message);
      }
    }
  } catch (err) {
    console.error('[Scheduler] Error running scheduled check:', err);
  }
});

console.log('[Scheduler] Campaign scheduler started (checks every minute)');
