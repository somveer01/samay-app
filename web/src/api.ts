export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, data: Record<string, unknown>) {
    super(String(data.error ?? `HTTP ${status}`));
    this.status = status;
    this.data = data;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Fired when the server says the session is gone, so the app can show Login. */
export const UNAUTHORIZED_EVENT = 'samay:unauthorized';

export async function api<T>(path: string, method: Method = 'GET', body?: unknown): Promise<T> {
  // GitHub Pages build: no server, data stays on this device.
  if (__LOCAL__) return (await import('./localApi.ts')).localApi<T>(path, method, body);
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : {};
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(res.status, data);
  }
  return data as T;
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: 'student' | 'pro';
  lang: 'hi' | 'en';
  onboarded: boolean;
}

/** Local calendar day as YYYY-MM-DD (not UTC, so late-night logs land on the right day). */
export function today(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
