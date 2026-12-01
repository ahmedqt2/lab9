import { request } from './request.js';

export async function listBooks(filters, signal) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== undefined) query.set(key, String(value));
  }
  const { data, headers } = await request('/api/books?' + query.toString(), { signal });
  const count = headers.get('X-Total-Count');
  const total = Number(count);
  if (count === null || !Number.isSafeInteger(total) || total < 0 || !Array.isArray(data)) {
    throw new Error('Could not read the book list and total count from the server.');
  }
  return { books: data, total };
}

export const getStats = async (signal) =>
  (await request('/api/stats', { signal })).data;
export const addBook = async (body) =>
  (await request('/api/books', { method: 'POST', body })).data;
export const replaceBook = async (id, body) =>
  (await request('/api/books/' + id, { method: 'PUT', body })).data;
export const patchBook = async (id, body) =>
  (await request('/api/books/' + id, { method: 'PATCH', body })).data;
export const removeBook = async (id) =>
  (await request('/api/books/' + id, { method: 'DELETE' })).data;
