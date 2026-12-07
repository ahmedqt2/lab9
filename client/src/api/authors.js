import { request } from './request.js';

export const listAuthors = async (signal) =>
  (await request('/api/authors', { signal })).data;
export const addAuthor = async (body) =>
  (await request('/api/authors', { method: 'POST', body })).data;
export const updateAuthor = async (id, body) =>
  (await request('/api/authors/' + id, { method: 'PATCH', body })).data;
export const removeAuthor = async (id) =>
  (await request('/api/authors/' + id, { method: 'DELETE' })).data;
