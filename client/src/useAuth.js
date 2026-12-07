import { useContext } from 'react';
import { AuthContext } from './auth-context.js';

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be inside AuthProvider');
  return auth;
}
