import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { auth } from '../services/firebaseConfig';
import { User as FirebaseUser } from 'firebase/auth';

interface AuthContextType {
  user: FirebaseUser | null;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clearError = () => setError(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(
      async currentUser => {
        if (currentUser) {
          try {
            const token = await currentUser.getIdToken();
            const apiUrl = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3001';
            const res = await fetch(`${apiUrl}/api/auth/verify`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.status === 403 || res.status === 401) {
              await auth.signOut();
              setUser(null);
              setError('Access denied. Your account is not authorised to access this admin portal.');
            } else {
              setUser(currentUser);
              setError(null);
            }
          } catch {
            // Backend unreachable — still allow in; API calls will fail with their own errors
            setUser(currentUser);
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      },
      err => {
        setError(err.message);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const logout = async () => {
    try {
      await auth.signOut();
      setUser(null);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, clearError, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
