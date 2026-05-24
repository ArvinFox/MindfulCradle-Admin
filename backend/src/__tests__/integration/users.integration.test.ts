/**
 * Integration tests — Users routes
 */

// ── Firebase mock ─────────────────────────────────────────────────────────────
const mockVerifyIdToken = jest.fn();
const mockGet = jest.fn();
const mockUpdate = jest.fn().mockResolvedValue(undefined);
const mockDelete = jest.fn().mockResolvedValue(undefined);
const mockBatchDelete = jest.fn();
const mockBatchCommit = jest.fn().mockResolvedValue(undefined);

function makeDoc(id: string, data: any) {
  return { id, exists: true, data: () => data, ref: {} };
}

function makeSubColRef(docs: any[]) {
  return {
    where: jest.fn().mockReturnThis(),
    get: jest.fn().mockResolvedValue({ docs }),
  };
}

const mockColRef = {
  doc: jest.fn(),
  where: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  startAfter: jest.fn().mockReturnThis(),
  get: mockGet,
};

jest.mock('firebase-admin', () => ({
  initializeApp: jest.fn(),
  credential: { cert: jest.fn() },
  auth: () => ({ verifyIdToken: mockVerifyIdToken }),
  firestore: Object.assign(
    jest.fn(() => ({
      collection: jest.fn().mockReturnValue(mockColRef),
      batch: jest.fn().mockReturnValue({
        delete: mockBatchDelete,
        commit: mockBatchCommit,
      }),
    })),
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

function asAdmin() {
  mockVerifyIdToken.mockResolvedValue({ uid: ADMIN_UID });
}

const SAMPLE_USERS = [
  { id: 'u1', fullName: 'Alice', email: 'alice@example.com' },
  { id: 'u2', fullName: 'Bob', email: 'bob@example.com' },
];

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/users', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  it('returns user list for admin', async () => {
    asAdmin();
    mockGet.mockResolvedValueOnce({
      docs: SAMPLE_USERS.map(u => makeDoc(u.id, u)),
    });

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.users).toBeDefined();
    expect(res.body.hasMore).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/users/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 200 with user data when user exists', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({
      get: jest.fn().mockResolvedValue(makeDoc('u1', SAMPLE_USERS[0])),
    });

    const res = await request(app)
      .get('/api/users/u1')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 'u1' });
  });

  it('returns 400 when user does not exist', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({
      get: jest.fn().mockResolvedValue({ exists: false, data: () => null }),
    });

    const res = await request(app)
      .get('/api/users/nonexistent')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(400);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('PUT /api/users/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('updates a user and returns updated data', async () => {
    asAdmin();
    mockColRef.doc.mockReturnValueOnce({
      update: jest.fn().mockResolvedValue(undefined),
    });

    const res = await request(app)
      .put('/api/users/u1')
      .set('Authorization', 'Bearer token')
      .send({ fullName: 'Alice Updated' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 'u1', fullName: 'Alice Updated' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('DELETE /api/users/:id', () => {
  afterEach(() => jest.clearAllMocks());

  it('deletes a user and returns success', async () => {
    asAdmin();
    const progressDocs = [makeDoc('p1', {}), makeDoc('p2', {})];
    mockColRef.doc.mockReturnValueOnce({
      delete: jest.fn().mockResolvedValue(undefined),
    });
    // The service also queries userProgress collection
    mockColRef.where.mockReturnThis();
    mockGet.mockResolvedValueOnce({ docs: progressDocs });

    const res = await request(app)
      .delete('/api/users/u1')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/users/search/:query', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns matched users', async () => {
    asAdmin();
    mockGet.mockResolvedValueOnce({
      docs: [makeDoc('u1', SAMPLE_USERS[0])],
    });

    const res = await request(app)
      .get('/api/users/search/alice')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
