/**
 * Integration tests — Notifications routes
 * Tests template CRUD and the send/schedule endpoints.
 */

// ── Firebase mock ─────────────────────────────────────────────────────────────
const mockVerifyIdToken = jest.fn();
const mockSend = jest.fn();
const mockGet = jest.fn();
const mockAdd = jest.fn();
const mockUpdate = jest.fn().mockResolvedValue(undefined);
const mockDelete = jest.fn().mockResolvedValue(undefined);

function makeDoc(id: string, data: any) {
  return {
    id,
    data: () => data,
    ref: {},
  };
}

const mockColRef: any = {
  doc: jest.fn().mockImplementation(() => ({
    get: jest.fn(),
    update: mockUpdate,
    delete: mockDelete,
  })),
  add: mockAdd,
  orderBy: jest.fn().mockReturnThis(),
  get: mockGet,
};

jest.mock('firebase-admin', () => ({
  initializeApp: jest.fn(),
  credential: { cert: jest.fn() },
  auth: () => ({ verifyIdToken: mockVerifyIdToken }),
  firestore: Object.assign(
    jest.fn(() => ({ collection: jest.fn().mockReturnValue(mockColRef) })),
    {
      Timestamp: {
        fromDate: (d: Date) => ({ toDate: () => d, seconds: Math.floor(d.getTime() / 1000) }),
      },
      FieldValue: { serverTimestamp: () => null },
    }
  ),
  messaging: jest.fn(() => ({ send: mockSend })),
  apps: [],
}));

import request from 'supertest';
import { createApp } from '../../app';

const ADMIN_UID = 'admin-uid-test';
const app = createApp([ADMIN_UID]);

function asAdmin() {
  mockVerifyIdToken.mockResolvedValue({ uid: ADMIN_UID });
}

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/notifications/templates', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/notifications/templates');
    expect(res.status).toBe(401);
  });

  it('returns template list for admin', async () => {
    asAdmin();
    mockGet.mockResolvedValueOnce({
      docs: [
        makeDoc('tmpl-1', { title: 'Hello', body: 'World', target: 'all_users' }),
      ],
    });

    const res = await request(app)
      .get('/api/notifications/templates')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].id).toBe('tmpl-1');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('POST /api/notifications/templates', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 400 when required fields are missing', async () => {
    asAdmin();
    const res = await request(app)
      .post('/api/notifications/templates')
      .set('Authorization', 'Bearer token')
      .send({ title: 'Only title' }); // missing body and target

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('creates a template and returns 201', async () => {
    asAdmin();
    mockAdd.mockResolvedValueOnce({ id: 'new-tmpl-id' });

    const payload = { title: 'Reminder', body: 'Take a breath', target: 'all_users' };

    const res = await request(app)
      .post('/api/notifications/templates')
      .set('Authorization', 'Bearer token')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.id).toBe('new-tmpl-id');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('PUT /api/notifications/templates/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 400 when required fields are missing', async () => {
    asAdmin();
    const res = await request(app)
      .put('/api/notifications/templates/tmpl-1')
      .set('Authorization', 'Bearer token')
      .send({ title: 'Incomplete' }); // no body or target

    expect(res.status).toBe(400);
  });

  it('updates a template and returns 200', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({ update: jest.fn().mockResolvedValue(undefined) });

    const res = await request(app)
      .put('/api/notifications/templates/tmpl-1')
      .set('Authorization', 'Bearer token')
      .send({ title: 'Updated', body: 'New body', target: 'lang_en' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 'tmpl-1', title: 'Updated' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('DELETE /api/notifications/templates/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('deletes a template and returns success', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({ delete: jest.fn().mockResolvedValue(undefined) });

    const res = await request(app)
      .delete('/api/notifications/templates/tmpl-1')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('POST /api/notifications/send', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 400 when required fields are missing', async () => {
    asAdmin();
    const res = await request(app)
      .post('/api/notifications/send')
      .set('Authorization', 'Bearer token')
      .send({ title: 'No body or target' });

    expect(res.status).toBe(400);
  });

  it('sends a topic notification and returns 200', async () => {
    asAdmin();
    const campaignRef = { id: 'campaign-1', update: jest.fn().mockResolvedValue(undefined) };
    mockAdd.mockResolvedValueOnce(campaignRef);
    mockSend.mockResolvedValueOnce('msg-id-123');

    const res = await request(app)
      .post('/api/notifications/send')
      .set('Authorization', 'Bearer token')
      .send({ title: 'Push Alert', body: 'Check the app!', target: 'all_users' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.campaignId).toBe('campaign-1');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('POST /api/notifications/schedule', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 400 when scheduledAt is missing', async () => {
    asAdmin();
    const res = await request(app)
      .post('/api/notifications/schedule')
      .set('Authorization', 'Bearer token')
      .send({ title: 'Scheduled', body: 'Coming soon', target: 'all_users' });

    expect(res.status).toBe(400);
  });

  it('returns 400 when scheduledAt is in the past', async () => {
    asAdmin();
    const res = await request(app)
      .post('/api/notifications/schedule')
      .set('Authorization', 'Bearer token')
      .send({
        title: 'Old',
        body: 'Past date',
        target: 'all_users',
        scheduledAt: new Date(2000, 1, 1).toISOString(),
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/future/i);
  });

  it('schedules a notification successfully', async () => {
    asAdmin();
    mockAdd.mockResolvedValueOnce({ id: 'sched-campaign-1' });

    const futureDate = new Date(Date.now() + 3_600_000).toISOString(); // 1 hour from now

    const res = await request(app)
      .post('/api/notifications/schedule')
      .set('Authorization', 'Bearer token')
      .send({
        title: 'Upcoming',
        body: 'See you soon',
        target: 'all_users',
        scheduledAt: futureDate,
        recurrence: 'once',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.campaignId).toBe('sched-campaign-1');
  });
});
