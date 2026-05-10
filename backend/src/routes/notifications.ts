import { Router, Request, Response } from 'express';
import * as admin from 'firebase-admin';

const router = Router();

const db = () => admin.firestore();
const messaging = () => admin.messaging();

const TEMPLATES = 'notification_templates';
const CAMPAIGNS = 'notification_campaigns';

// ─── Shared helper: send an FCM message and return the messageId ────────────
export async function dispatchFcm(
  title: string,
  body: string,
  target: string,
  userId?: string
): Promise<string> {
  if (target === 'user') {
    if (!userId) throw new Error('userId is required when target is "user"');

    const userDoc = await db().collection('users').doc(userId).get();
    const fcmToken = userDoc.data()?.fcmToken as string | undefined;

    if (!fcmToken) {
      throw new Error(
        'This user has no FCM token. They must have opened the app at least once.'
      );
    }

    return messaging().send({
      token: fcmToken,
      notification: { title, body },
      android: { priority: 'high' },
    });
  }

  // Topic send — all_users / lang_en / lang_si
  return messaging().send({
    topic: target,
    notification: { title, body },
    android: { priority: 'high' },
  });
}

// ═══════════════════════════════════════════════════════════════
// TEMPLATES — reusable message drafts
// ═══════════════════════════════════════════════════════════════

// GET /api/notifications/templates
router.get('/templates', async (_req: Request, res: Response) => {
  try {
    const snap = await db().collection(TEMPLATES).orderBy('createdAt', 'desc').get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// POST /api/notifications/templates
router.post('/templates', async (req: Request, res: Response) => {
  try {
    const { title, body, target } = req.body;
    if (!title || !body || !target) {
      return res.status(400).json({ error: 'title, body and target are required' });
    }
    const ref = await db().collection(TEMPLATES).add({
      title,
      body,
      target,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    res.status(201).json({ id: ref.id, title, body, target });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// PUT /api/notifications/templates/:id
router.put('/templates/:id', async (req: Request, res: Response) => {
  try {
    const { title, body, target } = req.body;
    if (!title || !body || !target) {
      return res.status(400).json({ error: 'title, body and target are required' });
    }
    await db().collection(TEMPLATES).doc(req.params.id).update({ title, body, target });
    res.json({ id: req.params.id, title, body, target });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// DELETE /api/notifications/templates/:id
router.delete('/templates/:id', async (req: Request, res: Response) => {
  try {
    await db().collection(TEMPLATES).doc(req.params.id).delete();
    res.json({ success: true });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// CAMPAIGNS — sent history + scheduled queue
// ═══════════════════════════════════════════════════════════════

// GET /api/notifications/campaigns
router.get('/campaigns', async (_req: Request, res: Response) => {
  try {
    const snap = await db().collection(CAMPAIGNS).orderBy('createdAt', 'desc').get();
    const campaigns = snap.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        // Convert Firestore Timestamps to ISO strings for JSON transport
        createdAt: data.createdAt?.toDate?.()?.toISOString() ?? null,
        sentAt: data.sentAt?.toDate?.()?.toISOString() ?? null,
        scheduledAt: data.scheduledAt?.toDate?.()?.toISOString() ?? null,
      };
    });
    res.json(campaigns);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// PUT /api/notifications/campaigns/:id
// Only allowed for 'scheduled' campaigns. Updates title, body, scheduledAt, recurrence.
router.put('/campaigns/:id', async (req: Request, res: Response) => {
  try {
    const { title, body, target, userId, scheduledAt, recurrence } = req.body;
    if (!title || !body || !target || !scheduledAt) {
      return res.status(400).json({ error: 'title, body, target and scheduledAt are required' });
    }

    const schedDate = new Date(scheduledAt);
    if (isNaN(schedDate.getTime()) || schedDate <= new Date()) {
      return res.status(400).json({ error: 'scheduledAt must be a valid future datetime' });
    }

    const docRef = db().collection(CAMPAIGNS).doc(req.params.id);
    const snap = await docRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Campaign not found' });
    if (snap.data()?.status !== 'scheduled') {
      return res.status(400).json({ error: 'Only scheduled campaigns can be edited' });
    }

    const rec = ['once', 'daily', 'weekly'].includes(recurrence) ? recurrence : 'once';

    await docRef.update({
      title,
      body,
      target,
      userId: userId ?? null,
      scheduledAt: admin.firestore.Timestamp.fromDate(schedDate),
      recurrence: rec,
    });

    res.json({ success: true, id: req.params.id });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// DELETE /api/notifications/campaigns/:id
router.delete('/campaigns/:id', async (req: Request, res: Response) => {
  try {
    await db().collection(CAMPAIGNS).doc(req.params.id).delete();
    res.json({ success: true });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// SEND — fire immediately, log as campaign
// ═══════════════════════════════════════════════════════════════

// POST /api/notifications/send
// Body: { title, body, target, userId? }
router.post('/send', async (req: Request, res: Response) => {
  try {
    const { title, body, target, userId } = req.body;
    if (!title || !body || !target) {
      return res.status(400).json({ error: 'title, body and target are required' });
    }

    // Write to Firestore FIRST so the campaign always appears in the UI,
    // even if FCM delivery fails.
    const ref = await db().collection(CAMPAIGNS).add({
      title,
      body,
      target,
      userId: userId ?? null,
      status: 'sending',
      recurrence: 'once',
      messageId: null,
      scheduledAt: null,
      sentAt: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    try {
      const messageId = await dispatchFcm(title, body, target, userId);
      await ref.update({
        status: 'sent',
        messageId,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      res.json({ success: true, messageId, campaignId: ref.id });
    } catch (fcmError: any) {
      await ref.update({ status: 'failed', errorMessage: fcmError.message });
      res.status(400).json({ error: fcmError.message, campaignId: ref.id });
    }
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// ═══════════════════════════════════════════════════════════════
// SCHEDULE — queue for future dispatch
// ═══════════════════════════════════════════════════════════════

// POST /api/notifications/schedule
// Body: { title, body, target, userId?, scheduledAt: ISO string, recurrence?: 'once'|'daily'|'weekly' }
router.post('/schedule', async (req: Request, res: Response) => {
  try {
    const { title, body, target, userId, scheduledAt, recurrence } = req.body;
    if (!title || !body || !target || !scheduledAt) {
      return res
        .status(400)
        .json({ error: 'title, body, target and scheduledAt are required' });
    }

    const schedDate = new Date(scheduledAt);
    if (isNaN(schedDate.getTime()) || schedDate <= new Date()) {
      return res.status(400).json({ error: 'scheduledAt must be a valid future datetime' });
    }

    const rec = ['once', 'daily', 'weekly'].includes(recurrence) ? recurrence : 'once';

    const ref = await db().collection(CAMPAIGNS).add({
      title,
      body,
      target,
      userId: userId ?? null,
      status: 'scheduled',
      recurrence: rec,
      messageId: null,
      scheduledAt: admin.firestore.Timestamp.fromDate(schedDate),
      sentAt: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.status(201).json({ success: true, campaignId: ref.id, scheduledAt, recurrence: rec });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

export default router;

