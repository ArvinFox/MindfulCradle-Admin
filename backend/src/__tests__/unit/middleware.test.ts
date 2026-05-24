/**
 * Unit tests for auth middleware
 * Tests verifyFirebaseToken, verifyAdminRole, and errorHandler
 * in isolation by mocking firebase-admin.
 */
import { Request, Response, NextFunction } from 'express';

// ── Mock firebase-admin BEFORE importing middleware ──────────────────────────
const mockVerifyIdToken = jest.fn();
jest.mock('firebase-admin', () => ({
  auth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));

import { verifyFirebaseToken, verifyAdminRole, errorHandler } from '../../middleware/auth';

// Helpers that build minimal Express req / res / next stubs
function buildReq(overrides: Partial<Request> = {}): Request {
  return {
    headers: {},
    user: undefined,
    ...overrides,
  } as unknown as Request;
}

function buildRes(): { res: Response; status: jest.Mock; json: jest.Mock } {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const res = { status, json } as unknown as Response;
  return { res, status, json };
}

// ─────────────────────────────────────────────────────────────────────────────
describe('verifyFirebaseToken', () => {
  afterEach(() => jest.clearAllMocks());

  it('returns 401 when Authorization header is missing', async () => {
    const req = buildReq({ headers: {} });
    const { res, status, json } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyFirebaseToken(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ error: 'Missing or invalid authorization header' });
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when Authorization header does not start with "Bearer "', async () => {
    const req = buildReq({ headers: { authorization: 'Basic abc123' } });
    const { res, status, json } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyFirebaseToken(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ error: 'Missing or invalid authorization header' });
  });

  it('calls next() and attaches decoded user on valid token', async () => {
    const decodedToken = { uid: 'user-abc', email: 'test@example.com' };
    mockVerifyIdToken.mockResolvedValueOnce(decodedToken);

    const req = buildReq({ headers: { authorization: 'Bearer valid-token' } });
    const { res } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyFirebaseToken(req, res, next);

    expect(mockVerifyIdToken).toHaveBeenCalledWith('valid-token');
    expect((req as any).user).toEqual(decodedToken);
    expect(next).toHaveBeenCalled();
  });

  it('returns 401 when verifyIdToken throws (invalid token)', async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error('Token expired'));

    const req = buildReq({ headers: { authorization: 'Bearer expired-token' } });
    const { res, json } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyFirebaseToken(req, res, next);

    expect(json).toHaveBeenCalledWith({ error: 'Invalid token' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('verifyAdminRole', () => {
  const ADMIN_UIDS = ['admin-uid-1', 'admin-uid-2'];

  it('returns 401 when req.user is not set', async () => {
    const req = buildReq({ user: undefined });
    const { res, status, json } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyAdminRole(ADMIN_UIDS)(req, res, next);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({ error: 'User not authenticated' });
  });

  it('returns 403 when user UID is not in adminUids list', async () => {
    const req = buildReq({ user: { uid: 'non-admin-uid' } } as any);
    const { res, status, json } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyAdminRole(ADMIN_UIDS)(req, res, next);

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith({ error: 'Unauthorized: Admin access required' });
  });

  it('calls next() when user UID is in adminUids list', async () => {
    const req = buildReq({ user: { uid: 'admin-uid-1' } } as any);
    const { res } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyAdminRole(ADMIN_UIDS)(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it('returns 403 when adminUids list is empty', async () => {
    const req = buildReq({ user: { uid: 'some-uid' } } as any);
    const { res, status } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    await verifyAdminRole([])(req, res, next);

    expect(status).toHaveBeenCalledWith(403);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('errorHandler', () => {
  it('returns 500 with the error message', () => {
    const err = new Error('Something exploded');
    const req = buildReq();
    const { res, status, json } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    errorHandler(err, req, res, next);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ error: 'Something exploded' });
  });

  it('returns 500 with generic message when error has no message', () => {
    const err = {};
    const req = buildReq();
    const { res, status, json } = buildRes();
    const next = jest.fn() as unknown as NextFunction;

    errorHandler(err, req, res, next);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });
});
