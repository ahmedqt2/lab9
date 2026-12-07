import { useEffect, useState } from 'react';
import { AuthContext } from './auth-context.js';
import * as authApi from './api/auth.js';
import { setAccessToken, registerUnauthorizedHandler } from './api/request.js';

const storageKey = 'reading-list-session';
function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (typeof saved?.token === 'string' && typeof saved?.user?.id === 'string' &&
        typeof saved.user.email === 'string' && ['user', 'admin'].includes(saved.user.role)) {
      return { token: saved.token, user: saved.user };
    }
  } catch { /* An invalid or unavailable storage value is not a session. */ }
  return null;
}
const initialSession = readSession();
// Runs before React mounts: reloaded pages cannot send an unauthenticated first request.
setAccessToken(initialSession?.token);

function persist(session) {
  try {
    if (session) localStorage.setItem(storageKey, JSON.stringify(session));
    else localStorage.removeItem(storageKey);
  } catch { /* The current tab can still use its in-memory session. */ }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(initialSession);
  const [checking, setChecking] = useState(Boolean(initialSession));
  const [message, setMessage] = useState('');
  const [sessionError, setSessionError] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const unregister = registerUnauthorizedHandler(() => {
      setAccessToken('');
      persist(null);
      setSession(null);
      setMessage('Your session has expired. Please log in again.');
    });
    return unregister;
  }, []);

  useEffect(() => {
    if (!initialSession) return;
    const controller = new AbortController();
    authApi.getMe(controller.signal).then((user) => {
      if (controller.signal.aborted) return;
      setSession((current) => {
        if (!current || current.token !== initialSession.token) return current;
        const updated = { token: current.token, user };
        persist(updated);
        return updated;
      });
      setSessionError(null);
    }).catch((error) => {
      if (!controller.signal.aborted && error.status !== 401) setSessionError(error);
    }).finally(() => {
      if (!controller.signal.aborted) setChecking(false);
    });
    return () => controller.abort();
  }, [retry]);

  function saveSession(next) {
    const clean = { token: next.token, user: next.user };
    setAccessToken(clean.token);
    persist(clean);
    setMessage('');
    setSessionError(null);
    setSession(clean);
  }
  async function login(email, password) {
    saveSession(await authApi.login({ email, password }));
  }
  async function register(email, password) {
    await authApi.register({ email, password });
    await login(email, password);
  }
  function logout() {
    setAccessToken('');
    persist(null);
    setSession(null);
    setSessionError(null);
    setMessage('');
  }
  function retrySession() {
    setChecking(true);
    setRetry((value) => value + 1);
  }
  return <AuthContext.Provider value={{
    user: session?.user || null, token: session?.token || '',
    login, register, logout, checking, message, sessionError, retrySession,
  }}>{children}</AuthContext.Provider>;
}
