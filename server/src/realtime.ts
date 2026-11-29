import type { Server } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { verifyToken, type TokenClaims } from './lib/auth';
import { store } from './store/store';

interface Client { ws: WebSocket; claims: TokenClaims }
const clients = new Set<Client>();

export type RealtimeEvent =
  | 'order.created' | 'order.updated' | 'pulse.updated' | 'cafe.status'
  | 'connect.request' | 'connect.updated' | 'menu.updated';

export function attachRealtime(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '', 'http://x');
    const claims = verifyToken(url.searchParams.get('token') ?? '');
    if (!claims) { ws.close(4401, 'unauthenticated'); return; }
    const client: Client = { ws, claims };
    clients.add(client);
    (ws as WebSocket & { alive?: boolean }).alive = true;
    ws.on('pong', () => ((ws as WebSocket & { alive?: boolean }).alive = true));
    ws.on('close', () => clients.delete(client));
    ws.send(JSON.stringify({ type: 'hello', data: { role: claims.role } }));
    if (claims.role === 'customer') {
      const s = store.session(claims.cafeId, claims.sub);
      if (s) s.lastSeenAt = new Date().toISOString();
    }
  });
  const beat = setInterval(() => {
    for (const c of clients) {
      const ws = c.ws as WebSocket & { alive?: boolean };
      if (!ws.alive) { ws.terminate(); clients.delete(c); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 30_000);
  wss.on('close', () => clearInterval(beat));
}

interface Target { staff?: boolean; sessionIds?: string[]; everyone?: boolean }

/** Sends an event to clients of one café only (tenant isolated). */
export function emit(cafeId: string, type: RealtimeEvent, data: unknown, to: Target) {
  const msg = JSON.stringify({ type, data });
  for (const { ws, claims } of clients) {
    if (claims.cafeId !== cafeId || ws.readyState !== WebSocket.OPEN) continue;
    const isStaff = claims.role !== 'customer';
    if (to.everyone || (to.staff && isStaff) || (!isStaff && to.sessionIds?.includes(claims.sub))) ws.send(msg);
  }
}
