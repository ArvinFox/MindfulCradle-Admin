/**
 * Integration tests — Videos routes
 * All Firestore calls are mocked; supertest exercises the full Express middleware stack.
 */

// ── Firebase mock ─────────────────────────────────────────────────────────────
const mockVerifyIdToken = jest.fn();

const mockGet = jest.fn();
const mockAdd = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();

function docRef(data?: any) {
  return {
    get: jest.fn().mockResolvedValue({
      id: 'vid-1',
      exists: !!data,
      data: () => data ?? null,
    }),
    update: mockUpdate.mockResolvedValue(undefined),
    delete: mockDelete.mockResolvedValue(undefined),
  };
}

const mockColRef = {
  doc: jest.fn().mockImplementation(() => docRef()),
  add: mockAdd,
  orderBy: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  get: mockGet,
};

jest.mock('firebase-admin', () => ({
  initializeApp: jest.fn(),
  credential: { cert: jest.fn() },
  auth: () => ({ verifyIdToken: mockVerifyIdToken }),
  firestore: Object.assign(
    jest.fn(() => ({ collection: jest.fn().mockReturnValue(mockColRef) })),
    {
      Timestamp: { fromDate: (d: Date) => d },
      FieldValue: { serverTimestamp: () => null },
    }
  ),
  messaging: jest.fn(),
  apps: [],
}));

import request from 'supertest';
import { createApp } from '../../app';

const ADMIN_UID = 'admin-uid-test';
const app = createApp([ADMIN_UID]);

// Helper: attach an admin token to each request
function asAdmin() {
  mockVerifyIdToken.mockResolvedValue({ uid: ADMIN_UID });
}

const SAMPLE_VIDEOS = [
  { id: 'vid-1', title: 'Session 1', youtubeId: 'yt1', duration: 300, sessionNumber: 1 },
  { id: 'vid-2', title: 'Session 2', youtubeId: 'yt2', duration: 600, sessionNumber: 2 },
];

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/videos', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 401 without auth token', async () => {
    const res = await request(app).get('/api/videos');
    expect(res.status).toBe(401);
  });

  it('returns video list for authenticated admin', async () => {
    asAdmin();
    mockGet.mockResolvedValueOnce({
      docs: SAMPLE_VIDEOS.map(v => ({ id: v.id, data: () => v })),
    });

    const res = await request(app)
      .get('/api/videos')
      .set('Authorization', 'Bearer valid-admin-token');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/videos/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 200 with video data when video exists', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce(docRef(SAMPLE_VIDEOS[0]));

    const res = await request(app)
      .get('/api/videos/vid-1')
      .set('Authorization', 'Bearer valid-admin-token');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 'vid-1' });
  });

  it('returns 400 when video does not exist', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({
      get: jest.fn().mockResolvedValue({ exists: false, data: () => null }),
    });

    const res = await request(app)
      .get('/api/videos/nonexistent')
      .set('Authorization', 'Bearer valid-admin-token');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/not found/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('POST /api/videos', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 400 when required fields are missing', async () => {
    asAdmin();
    const res = await request(app)
      .post('/api/videos')
      .set('Authorization', 'Bearer valid-admin-token')
      .send({ title: 'Missing fields' }); // no youtubeId, duration, sessionNumber

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/missing required fields/i);
  });

  it('creates a video and returns 201', async () => {
    asAdmin();
    mockAdd.mockResolvedValueOnce({ id: 'new-video-id' });

    const payload = {
      title: 'New Session',
      youtubeId: 'xyz123',
      duration: 450,
      sessionNumber: 3,
    };

    const res = await request(app)
      .post('/api/videos')
      .set('Authorization', 'Bearer valid-admin-token')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.id).toBe('new-video-id');
    expect(res.body.title).toBe('New Session');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('PUT /api/videos/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('updates a video and returns the updated data', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({
      update: jest.fn().mockResolvedValue(undefined),
    });

    const res = await request(app)
      .put('/api/videos/vid-1')
      .set('Authorization', 'Bearer valid-admin-token')
      .send({ title: 'Updated Title' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 'vid-1', title: 'Updated Title' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('DELETE /api/videos/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('deletes a video and returns success', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({
      delete: jest.fn().mockResolvedValue(undefined),
    });

    const res = await request(app)
      .delete('/api/videos/vid-1')
      .set('Authorization', 'Bearer valid-admin-token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
