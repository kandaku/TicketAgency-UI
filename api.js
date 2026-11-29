const API_BASE = 'https://ticketagency.onrender.com/';

export class ApiError extends Error {
  constructor(message, status = 0, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = Array.isArray(details) ? details : [];
  }
}

export async function request(path, { query, body, method = 'GET', signal } = {}) {
  const url = new URL(path, API_BASE);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== '' && value != null) url.searchParams.set(key, value);
  }
  const timeout = AbortSignal.timeout(65_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response;
  let data;
  try {
    response = await fetch(url, {
      method,
      headers: body == null ? undefined : { 'Content-Type': 'application/json' },
      body: body == null ? undefined : JSON.stringify(body),
      signal: requestSignal,
      cache: 'no-store',
    });
    data = response.status === 204 ? null : await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (response) {
      throw new ApiError(
        response.ok ? 'Сервер вернул неожиданный ответ.' : 'Сервер временно недоступен.',
        response.ok ? 0 : response.status,
      );
    }
    throw new ApiError(
      timeout.aborted ? 'Сервер долго не отвечает.' : 'Не удалось связаться с сервером.',
    );
  }

  if (!response.ok) {
    throw new ApiError(data?.error ?? 'Не удалось выполнить запрос.', response.status, data?.details);
  }
  return data;
}

export const get = (path, query, signal) => request(path, { query, signal });
export const post = (path, body) => request(path, { method: 'POST', body });

