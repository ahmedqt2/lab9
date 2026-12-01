const baseUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, '');

export async function request(path, { method = 'GET', body, signal } = {}) {
  if (!baseUrl) {
    throw new Error('Set VITE_API_URL in client/.env, then restart Vite');
  }

  const response = await fetch(baseUrl + path, {
    method,
    signal,
    ...(body === undefined ? {} : {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  const data = response.status === 204 ? null : await response.json();

  if (!response.ok) {
    const error = new Error(data?.error || 'Request failed (' + response.status + ')');
    error.status = response.status;
    error.details = Array.isArray(data?.details) ? data.details : [];
    throw error;
  }

  return { data, headers: response.headers };
}
