const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
let accessToken = '';
let unauthorizedHandler = () => {};

export function setAccessToken(token) { accessToken = token || ''; }
export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
  return () => { if (unauthorizedHandler === handler) unauthorizedHandler = () => {}; };
}

export async function request(path, { method = 'GET', body, signal, auth = true } = {}) {
  if (!baseUrl) {
    throw new Error('Set VITE_API_URL in client/.env, then restart Vite');
  }

  const sentToken = auth ? accessToken : '';
  const headers = {};
  if (sentToken) headers.Authorization = 'Bearer ' + sentToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(baseUrl + path, {
    method,
    signal,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 401 && sentToken && sentToken === accessToken) unauthorizedHandler();
  const data = response.status === 204 ? null : await response.json();

  if (!response.ok) {
    const error = new Error(data?.error || 'Request failed (' + response.status + ')');
    error.status = response.status;
    error.details = Array.isArray(data?.details) ? data.details : [];
    throw error;
  }

  return { data, headers: response.headers };
}
