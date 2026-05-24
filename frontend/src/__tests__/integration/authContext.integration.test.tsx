/**
 * Integration tests for AuthContext / AuthProvider
 * Firebase auth is mocked; fetch is mocked with vi.spyOn.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';

// ── Firebase mock ─────────────────────────────────────────────────────────────
let authStateCallback: ((user: any) => void) | null = null;

vi.mock('../../services/firebaseConfig', () => ({
  auth: {
    onAuthStateChanged: vi.fn((cb: (user: any) => void) => {
      authStateCallback = cb;
      // return unsubscribe fn
      return vi.fn();
    }),
    signOut: vi.fn().mockResolvedValue(undefined),
    currentUser: null,
  },
}));

import { AuthProvider, useAuth } from '../../contexts/AuthContext';

// ── Helper component to read context values ───────────────────────────────────
function Probe() {
  const { user, loading, error } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="user">{user ? (user as any).email : 'null'}</span>
      <span data-testid="error">{error ?? 'null'}</span>
    </div>
  );
}

function renderWithAuth() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
describe('AuthProvider', () => {
  beforeEach(() => {
    authStateCallback = null;
    vi.restoreAllMocks();
  });

  it('starts in loading state', () => {
    renderWithAuth();
    expect(screen.getByTestId('loading').textContent).toBe('true');
  });

  it('sets user to null and loading=false when signed out', async () => {
    renderWithAuth();

    await act(async () => {
      authStateCallback?.(null);
    });

    await waitFor(() =>
      expect(screen.getByTestId('loading').textContent).toBe('false')
    );
    expect(screen.getByTestId('user').textContent).toBe('null');
  });

  it('sets user when backend auth verify succeeds (200)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      status: 200,
      ok: true,
    } as Response);

    renderWithAuth();

    const mockFirebaseUser = {
      email: 'admin@example.com',
      getIdToken: vi.fn().mockResolvedValue('mock-token'),
    };

    await act(async () => {
      authStateCallback?.(mockFirebaseUser);
    });

    await waitFor(() =>
      expect(screen.getByTestId('loading').textContent).toBe('false')
    );

    expect(screen.getByTestId('user').textContent).toBe('admin@example.com');
    expect(screen.getByTestId('error').textContent).toBe('null');
  });

  it('signs out and sets error when backend returns 403', async () => {
    const { auth } = await import('../../services/firebaseConfig');
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      status: 403,
      ok: false,
    } as Response);

    renderWithAuth();

    const mockFirebaseUser = {
      email: 'nonadmin@example.com',
      getIdToken: vi.fn().mockResolvedValue('mock-token'),
    };

    await act(async () => {
      authStateCallback?.(mockFirebaseUser);
    });

    await waitFor(() =>
      expect(screen.getByTestId('loading').textContent).toBe('false')
    );

    expect(screen.getByTestId('user').textContent).toBe('null');
    expect(screen.getByTestId('error').textContent).toMatch(/not authorised/i);
    expect(auth.signOut).toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('useAuth — throws outside AuthProvider', () => {
  it('throws when used outside provider', () => {
    // Suppress React error boundary noise
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<Probe />)).toThrow('useAuth must be used within AuthProvider');

    consoleSpy.mockRestore();
  });
});
