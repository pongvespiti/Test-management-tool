import { CSRF_HEADER, CSRF_HEADER_VALUE } from '@tmt/shared';

export interface Id {
  id: number;
}

export type Call = <T = Id>(method: string, path: string, body?: unknown) => Promise<T>;

/** REST client of the in-process API, signed in with a session cookie. */
export function restClient(baseUrl: string, cookie: string): Call {
  return async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: { 'content-type': 'application/json', [CSRF_HEADER]: CSRF_HEADER_VALUE, cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${text}`);
    return (text ? JSON.parse(text) : null) as T;
  };
}
