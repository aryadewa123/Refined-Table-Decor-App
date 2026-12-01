import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import type { AtelierRole, AtelierSession } from '../types';

interface AtelierSessionContextValue {
  session: AtelierSession | null;
  effectiveRole: AtelierRole | null;
  previewRole: AtelierRole | null;
  setPreviewRole: (role: AtelierRole | null) => void;
  isAdmin: boolean;
  isDeveloper: boolean;
  verifying: boolean;
  authError: string | null;
  clearError: () => void;
  loginWithToken: (token: string, operatorName: string) => Promise<boolean>;
  loginWithGoogleAdmin: () => Promise<boolean>;
  signOutSession: () => Promise<void>;
  getSessionHeaders: () => Record<string, string>;
}

const AtelierSessionContext = createContext<AtelierSessionContextValue | null>(null);

export function AtelierSessionProvider({ children }: { children: ReactNode }) {
  // Strictly kept in React memory (never localStorage) for Bearer security
  const [session, setSession] = useState<AtelierSession | null>(null);
  const [previewRole, setPreviewRole] = useState<AtelierRole | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearError = useCallback(() => setAuthError(null), []);

  const loginWithToken = useCallback(async (token: string, operatorName: string): Promise<boolean> => {
    setAuthError(null);
    setVerifying(true);
    try {
      const res = await fetch('/api/access/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, operatorName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || 'Invalid Access Token.');
        return false;
      }
      setPreviewRole(null);
      setSession({
        sessionToken: data.sessionToken,
        operatorName: data.operatorName,
        role: data.role,
        authMethod: 'token',
        memberId: data.memberId,
      });
      return true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach verification server.');
      return false;
    } finally {
      setVerifying(false);
    }
  }, []);

  const loginWithGoogleAdmin = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setVerifying(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/access/google-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || 'This Google account does not have Admin privileges.');
        await firebaseSignOut(auth).catch(() => {});
        return false;
      }
      setPreviewRole(null);
      setSession({
        sessionToken: data.sessionToken,
        operatorName: data.operatorName,
        email: data.email,
        role: data.role,
        authMethod: 'google',
        memberId: data.memberId,
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
      return false;
    } finally {
      setVerifying(false);
    }
  }, []);

  const signOutSession = useCallback(async () => {
    setSession(null);
    setPreviewRole(null);
    setAuthError(null);
    if (auth.currentUser) {
      await firebaseSignOut(auth).catch(() => {});
    }
  }, []);

  // Re-validate in-memory session periodically or if rotated
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetch('/api/access/session', {
          headers: { Authorization: `Bearer ${session.sessionToken}` },
        });
        if (!res.ok && !cancelled) {
          setSession(null);
        }
      } catch {
        // Ignore transient network drops
      }
    };
    const id = window.setInterval(check, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [session]);

  const getSessionHeaders = useCallback((): Record<string, string> => {
    if (!session?.sessionToken) return {};
    return { Authorization: `Bearer ${session.sessionToken}` };
  }, [session]);

  const isDeveloper = session?.role === 'developer';
  const effectiveRole: AtelierRole | null = useMemo(() => {
    if (!session) return null;
    if (session.role === 'developer' && previewRole) {
      return previewRole;
    }
    return session.role;
  }, [session, previewRole]);

  const isAdmin = effectiveRole === 'admin' || effectiveRole === 'developer';

  return (
    <AtelierSessionContext.Provider
      value={{
        session,
        effectiveRole,
        previewRole,
        setPreviewRole,
        isAdmin,
        isDeveloper,
        verifying,
        authError,
        clearError,
        loginWithToken,
        loginWithGoogleAdmin,
        signOutSession,
        getSessionHeaders,
      }}
    >
      {children}
    </AtelierSessionContext.Provider>
  );
}

export function useAtelierSession() {
  const ctx = useContext(AtelierSessionContext);
  if (!ctx) {
    throw new Error('useAtelierSession must be used inside AtelierSessionProvider');
  }
  return ctx;
}
