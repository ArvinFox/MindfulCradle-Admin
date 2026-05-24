/**
 * Integration tests — Health & Auth endpoints
 * Uses supertest to exercise the real Express app with mocked Firebase.
 */

// ── Mock Firebase BEFORE importing the app ───────────────────────────────────
const mockVerifyIdToken = jest.fn();
jest.mock('firebase-admin', () => ({
  initializeApp: jest.fn(),
  credential: { cert: jest.fn() },
  auth: () => ({ verifyIdToken: mockVerifyIdToken }),
  firestore: Object.assign(jest.fn(() => ({ collection: jest.fn() })), {
    Timestamp: { fromDate: (d: Date) => d },
    FieldValue: { serverTimestamp: () => null },
  }),
  messaging: jest.fn(),
  apps: [],
}));

import request from 'supertest';
import { createApp } from '../../app';

const ADMIN_UID = 'admin-uid-test';
const app = createApp([ADMIN_UID]);

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.timestamp).toBeDefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/auth/verify', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 401 when no Authorization header is sent', async () => {
    const res = await request(app).get('/api/auth/verify');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/authorization/i);
  });

  it('returns 401 when token is invalid', async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error('Token invalid'));
    const res = await request(app)
      .get('/api/auth/verify')
      .set('Authorization', 'Bearer bad-token');
    expect(res.status).toBe(401);
  });

  it('returns 403 when user is authenticated but not an admin', async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: 'non-admin-uid' });
    const res = await request(app)
      .get('/api/auth/verify')
      .set('Authorization', 'Bearer valid-non-admin-token');
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/admin/i);
  });

  it('returns 200 when user is authenticated and is an admin', async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: ADMIN_UID });
    const res = await request(app)
      .get('/api/auth/verify')
      .set('Authorization', 'Bearer valid-admin-token');
    expect(res.status).toBe(200);
    expect(res.body.authorized).toBe(true);
  });
});
