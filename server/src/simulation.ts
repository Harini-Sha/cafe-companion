/**
 * Demo-mode simulation so a single presenter sees a living café:
 * - auto-advances orders through the preparation timeline,
 * - adds occasional background orders and feedback from "other guests",
 * - simulated Connect guests reply to waves and occasionally wave first.
 * Disable with DEMO_SIMULATION=false (staff then drive every status change).
 */
import { config } from './config';
import { store, buildOrder } from './store/store';
import { emit } from './realtime';
import { estimateMinutes, aggregatePulse, cafeStatus } from './domain';
import { minutesFromNow, pick, uid } from './lib/util';
import type { Order, OrderStatus } from './types';
import { publicOrder } from './routes/serialize';

export function updateOrder(order: Order, status: OrderStatus) {
  store.setStatus(order, status);
  if (status === 'ready' && order.payment.method !== 'pay_at_counter') order.payment.status = 'paid';
  const data = publicOrder(order);
  emit(order.cafeId, 'order.updated', data, { staff: true, sessionIds: [order.sessionId] });
  const cafe = store.cafeById(order.cafeId);
  if (cafe) emit(cafe.id, 'cafe.status', cafeStatus(cafe), { everyone: true });
}

export function startSimulation() {
  if (!config.simulation) return;
  const scale = config.timeScale;

  setInterval(() => {
    const now = Date.now();
    for (const o of store.orders) {
      if (o.status === 'completed' || o.status === 'cancelled') continue;
      const age = (now - Date.parse(o.createdAt)) / 1000;
      const total = (Date.parse(o.estimatedReadyAt) - Date.parse(o.createdAt)) / 1000;
      if (o.status === 'placed' && age > Math.min(20, total * 0.12)) updateOrder(o, 'accepted');
      else if (o.status === 'accepted' && age > Math.min(45, total * 0.25)) updateOrder(o, 'preparing');
      else if (o.status === 'preparing' && now >= Date.parse(o.estimatedReadyAt) - 5_000) updateOrder(o, 'ready');
      else if (o.status === 'ready' && o.isSimulated && now - Date.parse(o.readyAt!) > 90_000) updateOrder(o, 'completed');
    }
  }, 3_000);

  // Background orders from other guests.
  setInterval(() => {
    for (const cafe of store.cafes) {
      if (Math.random() > 0.55 || store.activeOrders(cafe.id).length > 7) continue;
      const menu = store.menuFor(cafe.id).filter((m) => m.available);
      if (!menu.length) continue;
      const lines = Array.from({ length: 1 + Math.floor(Math.random() * 2) }, () => pick(menu));
      const o = buildOrder(cafe.id, lines, Date.now(), true);
      o.tableLabel = o.mode === 'dine_in' ? pick(store.tablesFor(cafe.id)).label : undefined;
      o.estimatedReadyAt = minutesFromNow(estimateMinutes(cafe, Math.max(...lines.map((l) => l.prepMinutes)), lines.length));
      emit(cafe.id, 'order.created', publicOrder(o), { staff: true });
    }
  }, 50_000 * Math.max(0.5, scale));

  // Occasional voluntary feedback from other guests.
  setInterval(() => {
    for (const cafe of store.cafes) {
      if (Math.random() > 0.5) continue;
      const topic = pick(['atmosphere', 'music', 'waiting', 'service', 'crowd', 'food'] as const);
      const reaction = (Math.random() < (topic === 'waiting' ? 0.45 : 0.72) ? 3 : Math.random() < 0.6 ? 2 : 1) as 1 | 2 | 3;
      store.feedback.push({ id: uid(), cafeId: cafe.id, topic, reaction, createdAt: new Date().toISOString() });
      const p = aggregatePulse(cafe);
      emit(cafe.id, 'pulse.updated', { overall: p.overall, insights: p.insights }, { everyone: true });
    }
  }, 40_000);
}

/** Simulated guests respond to waves after a short, human-feeling pause. */
export function simulateReply(requestId: string) {
  if (!config.simulation) return;
  setTimeout(() => {
    const r = store.connections.find((c) => c.id === requestId);
    if (!r || r.status !== 'pending') return;
    const target = store.session(r.cafeId, r.toSessionId);
    if (!target?.isSimulated) return;
    r.status = Math.random() < 0.85 ? 'accepted' : 'declined';
    r.respondedAt = new Date().toISOString();
    emit(r.cafeId, 'connect.updated', { id: r.id, status: r.status }, { sessionIds: [r.fromSessionId] });
  }, 4_000 + Math.random() * 5_000);
}

/** After a guest joins discovery, one simulated guest with shared interests may wave first. */
export function simulateIncomingWave(cafeId: string, sessionId: string) {
  if (!config.simulation) return;
  setTimeout(() => {
    const me = store.session(cafeId, sessionId);
    if (!me?.discoverable) return;
    const already = new Set(store.connectionsFor(cafeId, sessionId).flatMap((c) => [c.fromSessionId, c.toSessionId]));
    const candidates = store.sessions.filter((s) => s.cafeId === cafeId && s.isSimulated && s.discoverable && !already.has(s.id))
      .map((s) => ({ s, shared: s.interests.filter((i) => me.interests.includes(i)) }))
      .filter((x) => x.shared.length > 0)
      .sort((a, b) => b.shared.length - a.shared.length);
    const pickOne = candidates[0];
    if (!pickOne) return;
    const req = {
      id: uid(), cafeId, fromSessionId: pickOne.s.id, toSessionId: sessionId, status: 'pending' as const,
      sharedInterests: pickOne.shared, createdAt: new Date().toISOString(),
    };
    store.connections.push(req);
    emit(cafeId, 'connect.request', { id: req.id }, { sessionIds: [sessionId] });
  }, 15_000 + Math.random() * 10_000);
}
