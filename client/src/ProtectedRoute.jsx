import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth.js';
import ErrorMessage from './components/ErrorMessage.jsx';

export default function ProtectedRoute() {
  const { user, token, checking, sessionError, retrySession } = useAuth();
  const location = useLocation();
  if (checking) return <main className="app-shell"><p role="status">Checking your session...</p></main>;
  if (!user || !token) return <Navigate to="/login" replace state={{ from: location }} />;
  if (sessionError) return <main className="app-shell"><ErrorMessage error={sessionError} onRetry={retrySession} /></main>;
  return <Outlet />;
}
