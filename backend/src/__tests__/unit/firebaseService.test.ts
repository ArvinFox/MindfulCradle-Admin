/**
 * Unit tests for FirebaseService
 * All Firestore calls are mocked — no real Firebase connection required.
 */

// ── Firestore document builder helpers ────────────────────────────────────────
function makeDoc(id: string, data: Record<string, any>) {
  return { id, exists: true, data: () => data, ref: { delete: jest.fn() } };
}

function makeSnapshot(docs: ReturnType<typeof makeDoc>[]) {
  return { docs, size: docs.length };
}

// ── Firestore mock chain builder ───────────────────────────────────────────────
// We keep the mock object at module level so individual tests can override behaviour.
const mockGet = jest.fn();
const mockSet = jest.fn().mockResolvedValue(undefined);
const mockUpdate = jest.fn().mockResolvedValue(undefined);
const mockDelete = jest.fn().mockResolvedValue(undefined);
const mockAdd = jest.fn();
const mockBatchDelete = jest.fn();
const mockBatchCommit = jest.fn().mockResolvedValue(undefined);
const mockBatch = jest.fn().mockReturnValue({
  delete: mockBatchDelete,
  commit: mockBatchCommit,
});

// Root Firestore mock
const mockFirestoreInstance = {
  collection: jest.fn(),
  batch: mockBatch,
};

class MockTimestamp {
  seconds: number;
  nanoseconds: number;
  constructor(seconds: number, nanoseconds: number) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }
  toDate() { return new Date(this.seconds * 1000 + Math.floor(this.nanoseconds / 1000000)); }
  static fromDate(d: Date) { return new MockTimestamp(Math.floor(d.getTime() / 1000), 0); }
}

jest.mock('firebase-admin', () => ({
  firestore: Object.assign(
    jest.fn(() => mockFirestoreInstance),
    {
      Timestamp: MockTimestamp,
      FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' },
    }
  ),
}));

import { FirebaseService } from '../../services/FirebaseService';

// ─────────────────────────────────────────────────────────────────────────────
describe('FirebaseService — parseDateInput (via getVideoTrends)', () => {
  // parseDateInput is private; we test it indirectly through methods that use it.
  // Direct boundary tests are written in the parseDateInput section below.

  let service: FirebaseService;
  beforeEach(() => {
    service = new FirebaseService();
    jest.clearAllMocks();
  });

  it('is instantiated without throwing', () => {
    expect(service).toBeInstanceOf(FirebaseService);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Helper: expose private parseDateInput for direct testing via any-cast
function parseDateInput(service: FirebaseService, value: unknown): Date | null {
  return (service as any).parseDateInput(value);
}

describe('FirebaseService — parseDateInput (private helper)', () => {
  let service: FirebaseService;
  beforeEach(() => { service = new FirebaseService(); });

  it('returns null for null / undefined / empty string', () => {
    expect(parseDateInput(service, null)).toBeNull();
    expect(parseDateInput(service, undefined)).toBeNull();
    expect(parseDateInput(service, '')).toBeNull();
  });

  it('returns a Date when passed a valid Date object', () => {
    const d = new Date('2025-01-01T00:00:00.000Z');
    expect(parseDateInput(service, d)).toEqual(d);
  });

  it('returns null for invalid Date objects', () => {
    expect(parseDateInput(service, new Date('not-a-date'))).toBeNull();
  });

  it('parses a valid ISO string', () => {
    const result = parseDateInput(service, '2025-06-15T10:00:00.000Z');
    expect(result).toBeInstanceOf(Date);
    expect(result!.toISOString()).toBe('2025-06-15T10:00:00.000Z');
  });

  it('returns null for an invalid string', () => {
    expect(parseDateInput(service, 'not-a-date')).toBeNull();
  });

  it('parses a numeric timestamp (ms since epoch)', () => {
    const ts = 1700000000000;
    const result = parseDateInput(service, ts);
    expect(result).toBeInstanceOf(Date);
    expect(result!.getTime()).toBe(ts);
  });

  it('parses a Firestore-style { seconds, nanoseconds } object', () => {
    const obj = { seconds: 1700000000, nanoseconds: 500000000 };
    const result = parseDateInput(service, obj);
    expect(result).toBeInstanceOf(Date);
    // 1700000000 * 1000 + floor(500000000 / 1000000) = 1700000000500
    expect(result!.getTime()).toBe(1700000000500);
  });

  it('parses a Firestore-style { _seconds, _nanoseconds } object (underscore variant)', () => {
    const obj = { _seconds: 1700000000, _nanoseconds: 0 };
    const result = parseDateInput(service, obj);
    expect(result).toBeInstanceOf(Date);
    expect(result!.getTime()).toBe(1700000000000);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('FirebaseService — getUsers', () => {
  let service: FirebaseService;

  beforeEach(() => {
    service = new FirebaseService();
    jest.clearAllMocks();
  });

  it('returns paginated users and hasMore=false when fewer docs than limit', async () => {
    const docs = [makeDoc('u1', { email: 'a@a.com' }), makeDoc('u2', { email: 'b@b.com' })];

    // collection('users').limit(limit+1).get()
    mockFirestoreInstance.collection.mockReturnValue({
      limit: jest.fn().mockReturnValue({ get: jest.fn().mockResolvedValue(makeSnapshot(docs)) }),
      doc: jest.fn(),
    });

    const result = await service.getUsers(20);

    expect(result.users).toHaveLength(2);
    expect(result.hasMore).toBe(false);
    expect(result.nextCursor).toBeNull();
  });

  it('sets hasMore=true and returns nextCursor when more docs exist', async () => {
    // If limit is 2 we fetch 3 docs (limit+1). Having 3 means there are more.
    const docs = [
      makeDoc('u1', {}),
      makeDoc('u2', {}),
      makeDoc('u3', {}), // extra doc
    ];

    mockFirestoreInstance.collection.mockReturnValue({
      limit: jest.fn().mockReturnValue({ get: jest.fn().mockResolvedValue(makeSnapshot(docs)) }),
      doc: jest.fn(),
    });

    const result = await service.getUsers(2);

    expect(result.users).toHaveLength(2);
    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBe('u2'); // last item of returned slice
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('FirebaseService — getUserById', () => {
  let service: FirebaseService;

  beforeEach(() => {
    service = new FirebaseService();
    jest.clearAllMocks();
  });

  it('returns the user when document exists', async () => {
    const docData = { email: 'test@example.com', fullName: 'Test User' };
    const docRef = { get: jest.fn().mockResolvedValue(makeDoc('uid-1', docData)) };

    mockFirestoreInstance.collection.mockReturnValue({ doc: jest.fn().mockReturnValue(docRef) });

    const user = await service.getUserById('uid-1');
    expect(user).toMatchObject({ id: 'uid-1', email: 'test@example.com' });
  });

  it('throws when user document does not exist', async () => {
    const docRef = {
      get: jest.fn().mockResolvedValue({ exists: false, data: () => null }),
    };
    mockFirestoreInstance.collection.mockReturnValue({ doc: jest.fn().mockReturnValue(docRef) });

    await expect(service.getUserById('nonexistent')).rejects.toThrow('Failed to fetch user');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('FirebaseService — createVideo', () => {
  let service: FirebaseService;

  beforeEach(() => {
    service = new FirebaseService();
    jest.clearAllMocks();
  });

  it('creates a video and returns it with the generated id', async () => {
    const addMock = jest.fn().mockResolvedValue({ id: 'new-video-id' });
    mockFirestoreInstance.collection.mockReturnValue({ add: addMock });

    const data = { title: 'Session 1', youtubeId: 'abc', duration: 300, sessionNumber: 1 };
    const result = await service.createVideo(data);

    expect(addMock).toHaveBeenCalledWith(data);
    expect(result).toMatchObject({ id: 'new-video-id', ...data });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('FirebaseService — updateUser', () => {
  let service: FirebaseService;

  beforeEach(() => {
    service = new FirebaseService();
    jest.clearAllMocks();
  });

  it('calls firestore update and returns merged data', async () => {
    const updateMock = jest.fn().mockResolvedValue(undefined);
    mockFirestoreInstance.collection.mockReturnValue({
      doc: jest.fn().mockReturnValue({ update: updateMock }),
    });

    const result = await service.updateUser('uid-1', { fullName: 'New Name' });

    expect(updateMock).toHaveBeenCalledWith({ fullName: 'New Name' });
    expect(result).toMatchObject({ id: 'uid-1', fullName: 'New Name' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('FirebaseService — deleteVideo', () => {
  let service: FirebaseService;

  beforeEach(() => {
    service = new FirebaseService();
    jest.clearAllMocks();
  });

  it('deletes the document and returns success', async () => {
    const deleteMock = jest.fn().mockResolvedValue(undefined);
    mockFirestoreInstance.collection.mockReturnValue({
      doc: jest.fn().mockReturnValue({ delete: deleteMock }),
    });

    const result = await service.deleteVideo('video-1');

    expect(deleteMock).toHaveBeenCalled();
    expect(result).toEqual({ success: true });
  });
});
