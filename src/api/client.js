export const API_URL = (import.meta.env.API_URL || '').trim().replace(/\/+$/, '');

export async function get(path, { query, signal, error, notFound } = {}) {
  const search = query ? '?' + new URLSearchParams(query) : '';
  const response = await fetch(API_URL + path + search, { signal });
  if (!response.ok) throw new Error((response.status === 404 && notFound) || error);
  return response.json();
}

export async function mutate(path, method, data, errorMessage) {
  const response = await fetch(API_URL + path, {
    method,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.error || errorMessage);
    error.status = response.status;
    throw error;
  }
  return result;
}
