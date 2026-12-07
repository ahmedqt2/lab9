import { request } from './request.js';

export const login = async (body) =>
  (await request('/api/auth/login', { method: 'POST', body, auth: false })).data;
export const register = async (body) =>
  (await request('/api/auth/register', { method: 'POST', body, auth: false })).data;
export const getMe = async (signal) => (await request('/api/me', { signal })).data;
