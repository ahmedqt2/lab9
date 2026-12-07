import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../useAuth.js';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function LoginPage() {
  const auth = useAuth();
  const location = useLocation();
  const [registering, setRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const from = location.state?.from;
  const destination = from?.pathname && from.pathname !== '/login'
    ? from.pathname + (from.search || '') + (from.hash || '') : '/books';
  if (auth.checking) return <main className="auth-shell"><p role="status">Checking your session...</p></main>;
  if (auth.user && auth.token) return <Navigate to={destination} replace />;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (registering) await auth.register(email, password);
      else await auth.login(email, password);
      setPassword('');
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-shell form-panel">
      <h1>Reading List</h1>
      <h2>{registering ? 'Create an account' : 'Log in'}</h2>
      <p>Keep your own books and discover shared authors.</p>
      {auth.message && <p role="status">{auth.message}</p>}
      <ErrorMessage error={error} />
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required
            value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" required minLength={registering ? 8 : undefined}
            autoComplete={registering ? 'new-password' : 'current-password'}
            value={password} onChange={(event) => setPassword(event.target.value)} />
          {registering && <small>At least 8 characters and at most 72 UTF-8 bytes.</small>}
          <button type="submit">{busy ? 'Please wait...' : registering ? 'Register' : 'Log in'}</button>
        </fieldset>
      </form>
      <button type="button" className="quiet" disabled={busy} onClick={() => {
        setRegistering((value) => !value); setError(null); setPassword('');
      }}>{registering ? 'Already have an account? Log in' : 'Need an account? Register'}</button>
    </main>
  );
}
