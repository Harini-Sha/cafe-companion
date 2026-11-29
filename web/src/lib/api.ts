export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}

export const storage = {
  get(key: string) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, v: string | null) { try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* private mode */ } },
};

export async function api<T>(path: string, opts: { method?: string; body?: unknown; token?: string | null; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: { ...(opts.body ? { 'content-type': 'application/json' } : {}), ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'You seem to be offline. Check your connection and try again.', 'offline');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Something went wrong.', data.code);
  return data as T;
}

type Handler = (type: string, data: unknown) => void;

/** Reconnecting WebSocket for live order/pulse/connect events. */
export function connectSocket(token: string, onEvent: Handler) {
  let ws: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  const open = () => {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`);
    ws.onopen = () => { retry = 0; };
    ws.onmessage = (e) => { try { const m = JSON.parse(e.data); onEvent(m.type, m.data); } catch { /* ignore */ } };
    ws.onclose = (e) => {
      if (closed || e.code === 4401) return;
      setTimeout(open, Math.min(15000, 800 * 2 ** retry++));
    };
  };
  open();
  return () => { closed = true; ws?.close(); };
}
