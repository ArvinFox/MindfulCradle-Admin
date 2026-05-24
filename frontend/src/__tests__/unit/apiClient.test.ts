/**
 * Unit tests for the APIClient service (api.ts)
 * Axios and Firebase auth are both mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock Firebase auth ────────────────────────────────────────────────────────
vi.mock('../../services/firebaseConfig', () => ({
  auth: {
    currentUser: { getIdToken: vi.fn().mockResolvedValue('mock-token') },
  },
}));

// ── Mock axios ────────────────────────────────────────────────────────────────
const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();
const mockInterceptorsRequestUse = vi.fn();
const mockInterceptorsResponseUse = vi.fn();

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => ({
      get: mockGet,
      post: mockPost,
      put: mockPut,
      delete: mockDelete,
      interceptors: {
        request: { use: mockInterceptorsRequestUse },
        response: { use: mockInterceptorsResponseUse },
      },
      defaults: { baseURL: 'http://localhost:3001' },
    })),
  },
}));

// Import AFTER mocks are set up
const { default: client } = await import('../../services/api');

// ─────────────────────────────────────────────────────────────────────────────
describe('APIClient — users', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getUsers calls GET /api/users with correct params', async () => {
    mockGet.mockResolvedValueOnce({ data: { users: [], hasMore: false } });
    const result = await client.getUsers(10, 'cursor-abc');
    expect(mockGet).toHaveBeenCalledWith('/api/users', { params: { limit: 10, startAfter: 'cursor-abc' } });
    expect(result).toEqual({ users: [], hasMore: false });
  });

  it('getUserById calls GET /api/users/:id', async () => {
    const user = { id: 'u1', fullName: 'Alice', email: 'alice@example.com' };
    mockGet.mockResolvedValueOnce({ data: user });
    const result = await client.getUserById('u1');
    expect(mockGet).toHaveBeenCalledWith('/api/users/u1');
    expect(result).toEqual(user);
  });

  it('updateUser calls PUT /api/users/:id', async () => {
    mockPut.mockResolvedValueOnce({ data: { id: 'u1', fullName: 'New Name' } });
    const result = await client.updateUser('u1', { fullName: 'New Name' });
    expect(mockPut).toHaveBeenCalledWith('/api/users/u1', { fullName: 'New Name' });
    expect(result).toMatchObject({ fullName: 'New Name' });
  });

  it('deleteUser calls DELETE /api/users/:id', async () => {
    mockDelete.mockResolvedValueOnce({ data: { success: true } });
    const result = await client.deleteUser('u1');
    expect(mockDelete).toHaveBeenCalledWith('/api/users/u1');
    expect(result.success).toBe(true);
  });

  it('searchUsers calls GET /api/users/search/:query', async () => {
    mockGet.mockResolvedValueOnce({ data: [] });
    await client.searchUsers('alice');
    expect(mockGet).toHaveBeenCalledWith('/api/users/search/alice');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('APIClient — videos', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getVideos calls GET /api/videos', async () => {
    mockGet.mockResolvedValueOnce({ data: [] });
    await client.getVideos();
    expect(mockGet).toHaveBeenCalledWith('/api/videos', { params: { limit: 50 } });
  });

  it('createVideo calls POST /api/videos', async () => {
    const payload = { title: 'S1', youtubeId: 'yt1', duration: 300, sessionNumber: 1, titleSi: '', youtubeIdSi: '' };
    mockPost.mockResolvedValueOnce({ data: { id: 'new-id', ...payload } });
    const result = await client.createVideo(payload);
    expect(mockPost).toHaveBeenCalledWith('/api/videos', payload);
    expect(result.id).toBe('new-id');
  });

  it('updateVideo calls PUT /api/videos/:id', async () => {
    mockPut.mockResolvedValueOnce({ data: { id: 'v1', title: 'Updated' } });
    await client.updateVideo('v1', { title: 'Updated' });
    expect(mockPut).toHaveBeenCalledWith('/api/videos/v1', { title: 'Updated' });
  });

  it('deleteVideo calls DELETE /api/videos/:id', async () => {
    mockDelete.mockResolvedValueOnce({ data: { success: true } });
    await client.deleteVideo('v1');
    expect(mockDelete).toHaveBeenCalledWith('/api/videos/v1');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('APIClient — analytics', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getAnalytics calls GET /api/analytics/overview', async () => {
    mockGet.mockResolvedValueOnce({ data: { totalUsers: 5 } });
    const result = await client.getAnalytics();
    expect(mockGet).toHaveBeenCalledWith('/api/analytics/overview');
    expect(result).toMatchObject({ totalUsers: 5 });
  });

  it('getVideoStats calls GET /api/analytics/videos', async () => {
    mockGet.mockResolvedValueOnce({ data: { totalVideos: 10 } });
    await client.getVideoStats();
    expect(mockGet).toHaveBeenCalledWith('/api/analytics/videos');
  });

  it('getVideoTrends passes days param', async () => {
    mockGet.mockResolvedValueOnce({ data: { trends: [], days: 7 } });
    await client.getVideoTrends(7);
    expect(mockGet).toHaveBeenCalledWith('/api/analytics/video-trends', { params: { days: 7 } });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('APIClient — notifications', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getNotificationTemplates calls GET /api/notifications/templates', async () => {
    mockGet.mockResolvedValueOnce({ data: [] });
    await client.getNotificationTemplates();
    expect(mockGet).toHaveBeenCalledWith('/api/notifications/templates');
  });

  it('saveNotificationTemplate calls POST /api/notifications/templates', async () => {
    const tmpl = { title: 'Hi', body: 'World', target: 'all_users' as const };
    mockPost.mockResolvedValueOnce({ data: { id: 'tmpl-1', ...tmpl } });
    const result = await client.saveNotificationTemplate(tmpl);
    expect(mockPost).toHaveBeenCalledWith('/api/notifications/templates', tmpl);
    expect(result.id).toBe('tmpl-1');
  });

  it('sendNotification calls POST /api/notifications/send', async () => {
    mockPost.mockResolvedValueOnce({ data: { success: true, messageId: 'msg-1', campaignId: 'c-1' } });
    const result = await client.sendNotification({ title: 'Push', body: 'Go!', target: 'all_users' });
    expect(mockPost).toHaveBeenCalledWith('/api/notifications/send', {
      title: 'Push', body: 'Go!', target: 'all_users',
    });
    expect(result.success).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('APIClient — questionnaires', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getAllQuestionnaireSettings calls GET /api/questionnaires/settings', async () => {
    mockGet.mockResolvedValueOnce({ data: {} });
    await client.getAllQuestionnaireSettings();
    expect(mockGet).toHaveBeenCalledWith('/api/questionnaires/settings');
  });

  it('getQuestionnaireSettings calls GET for the correct type', async () => {
    mockGet.mockResolvedValueOnce({ data: { type: 'maas' } });
    await client.getQuestionnaireSettings('maas');
    expect(mockGet).toHaveBeenCalledWith('/api/questionnaires/settings/maas');
  });

  it('updateQuestionnaireSettings calls PUT with data', async () => {
    mockPut.mockResolvedValueOnce({ data: { type: 'pws18' } });
    await client.updateQuestionnaireSettings('pws18', { attempt_1_date: null });
    expect(mockPut).toHaveBeenCalledWith('/api/questionnaires/settings/pws18', { attempt_1_date: null });
  });
});
