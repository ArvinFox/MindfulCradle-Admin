/**
 * Integration tests — Questionnaires routes
 * FirebaseService prototype methods are spied on so we avoid real Firestore calls.
 */

// ── Firebase mock (must come first so FirebaseService can be imported) ────────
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
import FirebaseService from '../../services/FirebaseService';

const ADMIN_UID = 'admin-uid-test';
const app = createApp([ADMIN_UID]);

function asAdmin() {
  mockVerifyIdToken.mockResolvedValue({ uid: ADMIN_UID });
}

// Spies declared here; implementations are set in each describe block
let spyGetSettings: jest.SpyInstance;
let spyGetAllSettings: jest.SpyInstance;
let spyUpdateSettings: jest.SpyInstance;

beforeAll(() => {
  spyGetSettings = jest.spyOn(FirebaseService.prototype, 'getQuestionnaireSettings');
  spyGetAllSettings = jest.spyOn(FirebaseService.prototype, 'getAllQuestionnaireSettings');
  spyUpdateSettings = jest.spyOn(FirebaseService.prototype, 'updateQuestionnaireSettings');
});

afterEach(() => {
  jest.clearAllMocks();
});

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/questionnaires/settings/:type', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/questionnaires/settings/dass21');
    expect(res.status).toBe(401);
  });

  it('returns 400 for invalid questionnaire type', async () => {
    asAdmin();
    const res = await request(app)
      .get('/api/questionnaires/settings/invalid')
      .set('Authorization', 'Bearer token');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid questionnaire type/i);
  });

  it.each(['dass21', 'maas', 'pws18'] as const)(
    'returns 200 for valid type: %s',
    async (type) => {
      asAdmin();
      spyGetSettings.mockResolvedValueOnce({
        type,
        attempt_1_date: null,
        attempt_2_date: null,
        attempt_3_date: null,
      });

      const res = await request(app)
        .get(`/api/questionnaires/settings/${type}`)
        .set('Authorization', 'Bearer token');

      expect(res.status).toBe(200);
      expect(res.body.type).toBe(type);
    }
  );

  it('returns null dates when questionnaire doc does not exist', async () => {
    asAdmin();
    spyGetSettings.mockResolvedValueOnce({
      type: 'dass21',
      attempt_1_date: null,
      attempt_2_date: null,
      attempt_3_date: null,
    });

    const res = await request(app)
      .get('/api/questionnaires/settings/dass21')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      type: 'dass21',
      attempt_1_date: null,
      attempt_2_date: null,
      attempt_3_date: null,
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('GET /api/questionnaires/settings', () => {
  it('returns all questionnaire settings', async () => {
    asAdmin();
    spyGetAllSettings.mockResolvedValueOnce({
      dass21: { type: 'dass21', attempt_1_date: null, attempt_2_date: null, attempt_3_date: null },
      maas: { type: 'maas', attempt_1_date: null, attempt_2_date: null, attempt_3_date: null },
      pws18: { type: 'pws18', attempt_1_date: null, attempt_2_date: null, attempt_3_date: null },
    });

    const res = await request(app)
      .get('/api/questionnaires/settings')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('dass21');
    expect(res.body).toHaveProperty('maas');
    expect(res.body).toHaveProperty('pws18');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('PUT /api/questionnaires/settings/:type', () => {
  it('returns 400 for invalid type', async () => {
    asAdmin();
    const res = await request(app)
      .put('/api/questionnaires/settings/badtype')
      .set('Authorization', 'Bearer token')
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid questionnaire type/i);
  });

  it('updates questionnaire settings and returns 200', async () => {
    asAdmin();
    const futureDate = new Date(Date.now() + 86_400_000).toISOString();
    spyUpdateSettings.mockResolvedValueOnce({
      type: 'dass21',
      attempt_1_date: { seconds: 1234567890 },
      attempt_2_date: null,
      attempt_3_date: null,
    });

    const res = await request(app)
      .put('/api/questionnaires/settings/dass21')
      .set('Authorization', 'Bearer token')
      .send({
        attempt_1_date: futureDate,
        attempt_2_date: null,
        attempt_3_date: null,
      });

    expect(res.status).toBe(200);
    expect(res.body.type).toBe('dass21');
  });

  it('returns 400 when service throws', async () => {
    asAdmin();
    spyUpdateSettings.mockRejectedValueOnce(new Error('Firestore error'));

    const res = await request(app)
      .put('/api/questionnaires/settings/maas')
      .set('Authorization', 'Bearer token')
      .send({ attempt_1_date: null, attempt_2_date: null, attempt_3_date: null });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Firestore error/);
  });
});
