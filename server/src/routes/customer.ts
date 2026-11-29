import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { store } from '../store/store';
import { HttpError, optionalAuth, requireRole, signToken, tenant } from '../lib/auth';
import { aggregatePulse, cafeStatus, estimateMinutes, TOPICS } from '../domain';
import { menuAssistant, quickAnswer, similarItems } from '../ai/menu-ai';
import { emit } from '../realtime';
import { publicOrder, publicProfile, profileId } from './serialize';
import { simulateIncomingWave, simulateReply } from '../simulation';
import { coffeeAlias, hourIn, INTERESTS, minutesFromNow, nowIso, uid } from '../lib/util';
import type { CafeSession, MenuItem, OrderItem } from '../types';
import { isDrink } from '../ai/enrich';
import { aiMode } from '../config';

export const wrap = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) =>
  Promise.resolve(fn(req, res)).catch(next);

const r = Router({ mergeParams: true });
const customer = requireRole('customer');
const mySession = (req: Request): CafeSession => {
  const s = store.session(req.cafe!.id, req.auth!.sub);
  if (!s) throw new HttpError(401, 'Your café session has ended. Please start a new one.', 'session_expired');
  s.lastSeenAt = nowIso();
  return s;
};

const aiLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many questions at once — try again in a minute.' } });

// ── Café & menu ──────────────────────────────────────────────────────────────

r.get('/', tenant, (req, res) => {
  const c = req.cafe!;
  res.json({
    cafe: { slug: c.slug, name: c.name, tagline: c.tagline, location: c.location, openHours: c.openHours, currency: c.currency, events: c.events, timezone: c.timezone },
    status: cafeStatus(c),
    tables: store.tablesFor(c.id).map((t) => ({ label: t.label, zone: t.zone, seats: t.seats })),
    interests: INTERESTS,
    topics: TOPICS,
    aiMode: aiMode(),
  });
});

r.get('/status', tenant, (req, res) => res.json(cafeStatus(req.cafe!)));

r.get('/menu', tenant, (req, res) => {
  const c = req.cafe!;
  const sod = Date.now() - 6 * 3600_000;
  const counts = new Map<string, number>();
  for (const o of store.ordersFor(c.id)) if (Date.parse(o.createdAt) > sod) for (const i of o.items) counts.set(i.menuItemId, (counts.get(i.menuItemId) ?? 0) + i.quantity);
  const items = store.menuFor(c.id).map((m) => ({ ...m, orderedRecently: counts.get(m.id) ?? 0 }));
  const trending = [...items].filter((m) => m.available).sort((a, b) => b.orderedRecently - a.orderedRecently).slice(0, 5).map((m) => m.id);
  const hour = hourIn(Date.now(), c.timezone);
  const daypart = hour < 11 ? 'morning' : hour < 16 ? 'afternoon' : 'evening';
  // Daypart picks from item attributes, so it works for any café's menu.
  const drink = (m: MenuItem) => isDrink(m);
  const score = (m: MenuItem & { orderedRecently: number }) => (m.featured ? 2 : 0) + Math.min(3, m.orderedRecently) + (
    daypart === 'morning' ? (drink(m) && m.temperature === 'hot' ? 3 : 0) + (m.art.kind === 'pastry' || m.art.kind === 'plate' ? 3 : 0)
      : daypart === 'afternoon' ? (drink(m) && m.temperature === 'cold' ? 3 : 0) + (m.art.kind === 'sandwich' || m.art.kind === 'bowl' || m.art.kind === 'cake' ? 2 : 0)
        : (m.caffeine === 'none' || m.caffeine === 'low' ? 3 : 0) + (m.art.kind === 'cake' ? 2 : 0));
  const ranked = items.filter((m) => m.available).sort((a, b) => score(b) - score(a));
  // Two drinks and two bites, when the menu has both.
  const recommended = [...ranked.filter(drink).slice(0, 2), ...ranked.filter((m) => !drink(m)).slice(0, 2)]
    .concat(ranked).filter((m, i, a) => a.indexOf(m) === i).slice(0, 4).map((m) => m.id);
  res.json({ categories: store.categoriesFor(c.id), items, trending, recommended, daypart });
});

const quickSchema = z.object({ question: z.enum(['what', 'sweet', 'spicy', 'inside', 'similar']) });
r.post('/menu/:itemId/ask', tenant, optionalAuth, (req, res) => {
  const c = req.cafe!;
  const m = store.item(c.id, req.params.itemId);
  if (!m) throw new HttpError(404, 'That item is no longer on the menu.');
  const { question } = quickSchema.parse(req.body);
  store.questions.push({ cafeId: c.id, itemId: m.id, kind: question, at: nowIso() });
  if (question === 'similar') return res.json({ answer: `If you like the ${m.name}, you might enjoy:`, similar: similarItems(c, m) });
  res.json({ answer: quickAnswer(m, question) });
});

const chatSchema = z.object({
  message: z.string().trim().min(1).max(500),
  history: z.array(z.object({ role: z.enum(['user', 'model']), text: z.string().max(2000) })).max(12).default([]),
});
r.post('/ai/assistant', tenant, aiLimiter, wrap(async (req, res) => {
  const { message, history } = chatSchema.parse(req.body);
  store.questions.push({ cafeId: req.cafe!.id, kind: 'assistant', at: nowIso() });
  res.json(await menuAssistant(req.cafe!, message, history));
}));

// ── Sessions & customer accounts ─────────────────────────────────────────────

const sessionSchema = z.object({ tableLabel: z.string().max(8).optional(), mode: z.enum(['dine_in', 'takeaway']).default('dine_in') });
r.post('/sessions', tenant, optionalAuth, (req, res) => {
  const c = req.cafe!;
  const input = sessionSchema.parse(req.body ?? {});
  if (input.tableLabel && !store.tablesFor(c.id).some((t) => t.label === input.tableLabel)) throw new HttpError(400, 'That table code was not recognised.');
  const s = store.createSession(c.id, { ...input, userId: req.auth?.userId });
  res.status(201).json({ token: signToken({ sub: s.id, cafeId: c.id, role: 'customer', userId: s.userId }), session: selfSession(s) });
});

r.patch('/sessions/me', tenant, customer, (req, res) => {
  const s = mySession(req);
  Object.assign(s, sessionSchema.partial().parse(req.body));
  res.json({ session: selfSession(s) });
});

r.get('/sessions/me', tenant, customer, (req, res) => {
  const s = mySession(req);
  const user = s.userId ? store.users.find((u) => u.id === s.userId) : undefined;
  res.json({ session: selfSession(s), user: user ? { id: user.id, name: user.name, email: user.email } : null });
});

const selfSession = (s: CafeSession) => ({
  id: s.id, tableLabel: s.tableLabel ?? null, mode: s.mode, alias: s.alias, displayName: s.displayName ?? null,
  discoverable: s.discoverable, interests: s.interests, vibe: s.vibe ?? null,
});

const credSchema = z.object({ email: z.string().email().max(120), password: z.string().min(8).max(100), name: z.string().trim().min(1).max(60).optional() });

r.post('/auth/register', tenant, customer, wrap(async (req, res) => {
  const { email, password, name } = credSchema.parse(req.body);
  if (store.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw new HttpError(409, 'An account with this email already exists. Try signing in.');
  const user = { id: uid(), email, name: name ?? email.split('@')[0], passwordHash: await bcrypt.hash(password, 10), role: 'customer' as const, createdAt: nowIso() };
  store.users.push(user);
  return linkUser(req, res, user.id);
}));

r.post('/auth/login', tenant, customer, wrap(async (req, res) => {
  const { email, password } = credSchema.omit({ name: true }).parse(req.body);
  const user = store.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Email or password is incorrect.');
  return linkUser(req, res, user.id);
}));

r.post('/auth/logout', tenant, customer, (req, res) => {
  const s = mySession(req);
  s.userId = undefined;
  res.json({ token: signToken({ sub: s.id, cafeId: req.cafe!.id, role: 'customer' }) });
});

function linkUser(req: Request, res: Response, userId: string) {
  const s = mySession(req);
  s.userId = userId;
  // Attach this session's earlier guest orders to the account.
  for (const o of store.ordersFor(req.cafe!.id)) if (o.sessionId === s.id) o.userId = userId;
  const u = store.users.find((x) => x.id === userId)!;
  res.json({ token: signToken({ sub: s.id, cafeId: req.cafe!.id, role: 'customer', userId }), user: { id: u.id, name: u.name, email: u.email } });
}

// ── Orders ───────────────────────────────────────────────────────────────────

const orderSchema = z.object({
  mode: z.enum(['dine_in', 'takeaway']),
  tableLabel: z.string().max(8).optional(),
  notes: z.string().max(300).optional(),
  paymentMethod: z.enum(['pay_at_counter', 'upi_demo', 'card_demo']).default('pay_at_counter'),
  items: z.array(z.object({
    menuItemId: z.string(),
    quantity: z.number().int().min(1).max(20),
    size: z.string().max(40).optional(),
    options: z.array(z.string().max(60)).max(12).default([]),
    removed: z.array(z.string().max(80)).max(12).default([]),
    instructions: z.string().max(200).optional(),
  })).min(1).max(30),
});

r.post('/orders', tenant, customer, (req, res) => {
  const c = req.cafe!;
  const s = mySession(req);
  const input = orderSchema.parse(req.body);
  if (input.mode === 'dine_in' && input.tableLabel && !store.tablesFor(c.id).some((t) => t.label === input.tableLabel)) throw new HttpError(400, 'Please choose a valid table.');

  // Prices are always recomputed server-side from the menu.
  const lines: OrderItem[] = input.items.map((li) => {
    const m = store.item(c.id, li.menuItemId);
    if (!m) throw new HttpError(400, 'An item in your cart is no longer on the menu.');
    if (!m.available) throw new HttpError(409, `${m.name} just sold out — please remove it from your cart.`, 'unavailable');
    const size = m.sizes.find((x) => x.label === li.size);
    const allOpts = m.customizations.flatMap((g) => g.options);
    const options = li.options.filter((o) => allOpts.some((x) => x.label === o));
    const unit = m.price + (size?.priceDelta ?? 0) + options.reduce((sum, o) => sum + (allOpts.find((x) => x.label === o)?.priceDelta ?? 0), 0);
    return {
      id: uid(), menuItemId: m.id, name: m.name, size: size?.label ?? m.sizes[0]?.label, options,
      removed: li.removed.filter((x) => m.removable.includes(x)), instructions: li.instructions, quantity: li.quantity,
      unitPrice: unit, lineTotal: unit * li.quantity, prepMinutes: m.prepMinutes,
    };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const tax = Math.round(subtotal * 0.05);
  const eta = estimateMinutes(c, Math.max(...lines.map((l) => l.prepMinutes)), lines.reduce((n, l) => n + l.quantity, 0));
  const order = {
    id: uid(), cafeId: c.id, code: store.nextOrderCode(c.id), sessionId: s.id, userId: s.userId, items: lines, mode: input.mode,
    tableLabel: input.mode === 'dine_in' ? input.tableLabel ?? s.tableLabel : undefined, notes: input.notes, status: 'placed' as const,
    subtotal, tax, total: subtotal + tax,
    payment: { id: uid(), method: input.paymentMethod, status: input.paymentMethod === 'pay_at_counter' ? 'pending' as const : 'paid' as const, amount: subtotal + tax, createdAt: nowIso() },
    createdAt: nowIso(), estimatedReadyAt: minutesFromNow(eta),
  };
  store.orders.push(order);
  emit(c.id, 'order.created', publicOrder(order), { staff: true });
  emit(c.id, 'cafe.status', cafeStatus(c), { everyone: true });
  res.status(201).json({ order: publicOrder(order) });
});

r.get('/orders', tenant, customer, (req, res) => {
  const s = mySession(req);
  const mine = store.ordersFor(req.cafe!.id).filter((o) => o.sessionId === s.id || (s.userId && o.userId === s.userId));
  res.json({ orders: mine.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(publicOrder) });
});

r.get('/orders/:id', tenant, customer, (req, res) => {
  const s = mySession(req);
  const o = store.order(req.cafe!.id, req.params.id);
  if (!o || (o.sessionId !== s.id && (!s.userId || o.userId !== s.userId))) throw new HttpError(404, 'Order not found.');
  res.json({ order: publicOrder(o) });
});

r.post('/orders/:id/cancel', tenant, customer, (req, res) => {
  const s = mySession(req);
  const o = store.order(req.cafe!.id, req.params.id);
  if (!o || o.sessionId !== s.id) throw new HttpError(404, 'Order not found.');
  if (o.status !== 'placed') throw new HttpError(409, 'The barista has already started on this order — please ask at the counter.');
  store.setStatus(o, 'cancelled');
  if (o.payment.status === 'paid') o.payment.status = 'refunded';
  emit(o.cafeId, 'order.updated', publicOrder(o), { staff: true, sessionIds: [o.sessionId] });
  res.json({ order: publicOrder(o) });
});

// ── Connect (opt-in, anonymous) ──────────────────────────────────────────────

const profileSchema = z.object({
  discoverable: z.boolean(),
  interests: z.array(z.enum(INTERESTS)).max(6).default([]),
  vibe: z.string().trim().max(60).optional(),
});

r.put('/connect/profile', tenant, customer, (req, res) => {
  const s = mySession(req);
  const input = profileSchema.parse(req.body);
  const joining = input.discoverable && !s.discoverable;
  s.discoverable = input.discoverable;
  s.interests = input.discoverable ? input.interests : [];
  s.vibe = input.discoverable ? input.vibe || undefined : undefined;
  if (!s.discoverable) {
    // Leaving discovery withdraws every pending wave, in both directions.
    for (const c of store.connectionsFor(s.cafeId, s.id)) if (c.status === 'pending') c.status = 'cancelled';
  }
  if (joining) simulateIncomingWave(s.cafeId, s.id);
  res.json({ session: selfSession(s) });
});

r.post('/connect/shuffle-alias', tenant, customer, (req, res) => {
  const s = mySession(req);
  s.alias = coffeeAlias();
  res.json({ session: selfSession(s) });
});

r.get('/connect', tenant, customer, (req, res) => {
  const c = req.cafe!;
  const me = mySession(req);
  const mine = store.connectionsFor(c.id, me.id);
  const others = (me.discoverable ? store.sessions : []).filter((s) => s.cafeId === c.id && s.id !== me.id && s.discoverable && Date.now() - Date.parse(s.lastSeenAt) < 3 * 3600_000);
  const people = others.map((s) => {
    const conn = mine.find((x) => (x.fromSessionId === s.id || x.toSessionId === s.id) && x.status !== 'cancelled');
    return { ...publicProfile(s, me), connection: conn ? { id: conn.id, status: conn.status, direction: conn.fromSessionId === me.id ? 'outgoing' : 'incoming' } : null };
  }).sort((a, b) => b.shared.length - a.shared.length);
  const interestCounts = Object.fromEntries(INTERESTS.map((i) => [i, store.sessions.filter((s) => s.cafeId === c.id && s.discoverable && s.interests.includes(i)).length]));
  res.json({ me: selfSession(me), people, interestCounts });
});

r.post('/connect/requests', tenant, customer, (req, res) => {
  const c = req.cafe!;
  const me = mySession(req);
  if (!me.discoverable) throw new HttpError(400, 'Join discovery first to send a wave.');
  const { profileId: pid } = z.object({ profileId: z.string().length(16) }).parse(req.body);
  const target = store.sessions.find((s) => s.cafeId === c.id && s.discoverable && profileId(s) === pid);
  if (!target || target.id === me.id) throw new HttpError(404, 'That guest is no longer discoverable.');
  const existing = store.connectionsFor(c.id, me.id).find((x) => (x.toSessionId === target.id || x.fromSessionId === target.id) && x.status !== 'cancelled' && x.status !== 'declined');
  if (existing) return res.json({ id: existing.id, status: existing.status });
  const reqst = { id: uid(), cafeId: c.id, fromSessionId: me.id, toSessionId: target.id, status: 'pending' as const, sharedInterests: target.interests.filter((i) => me.interests.includes(i)), createdAt: nowIso() };
  store.connections.push(reqst);
  emit(c.id, 'connect.request', { id: reqst.id }, { sessionIds: [target.id] });
  simulateReply(reqst.id);
  res.status(201).json({ id: reqst.id, status: reqst.status });
});

r.post('/connect/requests/:id/respond', tenant, customer, (req, res) => {
  const me = mySession(req);
  const { accept } = z.object({ accept: z.boolean() }).parse(req.body);
  const reqst = store.connections.find((x) => x.id === req.params.id && x.cafeId === me.cafeId && x.toSessionId === me.id);
  if (!reqst || reqst.status !== 'pending') throw new HttpError(404, 'This wave is no longer active.');
  reqst.status = accept ? 'accepted' : 'declined';
  reqst.respondedAt = nowIso();
  emit(me.cafeId, 'connect.updated', { id: reqst.id, status: reqst.status }, { sessionIds: [reqst.fromSessionId] });
  res.json({ id: reqst.id, status: reqst.status });
});

r.post('/connect/requests/:id/cancel', tenant, customer, (req, res) => {
  const me = mySession(req);
  const reqst = store.connections.find((x) => x.id === req.params.id && x.cafeId === me.cafeId && (x.fromSessionId === me.id || x.toSessionId === me.id));
  if (!reqst) throw new HttpError(404, 'Not found.');
  reqst.status = 'cancelled';
  const other = reqst.fromSessionId === me.id ? reqst.toSessionId : reqst.fromSessionId;
  emit(me.cafeId, 'connect.updated', { id: reqst.id, status: reqst.status }, { sessionIds: [other] });
  res.json({ id: reqst.id, status: reqst.status });
});

// ── Café Pulse ───────────────────────────────────────────────────────────────

const feedbackSchema = z.object({
  responses: z.array(z.object({ topic: z.enum(['atmosphere', 'music', 'waiting', 'service', 'crowd', 'food']), reaction: z.union([z.literal(1), z.literal(2), z.literal(3)]) })).min(1).max(6),
  comment: z.string().trim().max(280).optional(),
});

r.post('/feedback', tenant, customer, (req, res) => {
  const c = req.cafe!;
  const s = mySession(req);
  const { responses, comment } = feedbackSchema.parse(req.body);
  const recent = store.feedback.filter((f) => f.sessionId === s.id && Date.now() - Date.parse(f.createdAt) < 10 * 60_000).length;
  if (recent >= 12) throw new HttpError(429, 'Thanks! You have shared plenty for now — try again a little later.');
  responses.forEach((x, i) => store.feedback.push({ id: uid(), cafeId: c.id, sessionId: s.id, topic: x.topic, reaction: x.reaction, comment: i === 0 ? comment || undefined : undefined, createdAt: nowIso() }));
  const p = aggregatePulse(c);
  emit(c.id, 'pulse.updated', { overall: p.overall, insights: p.insights }, { everyone: true });
  res.status(201).json({ ok: true });
});

r.get('/pulse', tenant, (req, res) => {
  const p = aggregatePulse(req.cafe!);
  // Guests see the aggregate only — no comments.
  res.json({ overall: p.overall, topics: p.topics.map(({ id, label, score, count, great, okay, poor }) => ({ id, label, score, count, great, okay, poor })), timeline: p.timeline });
});

export default r;
