import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { addCafe, addStaff, importItems, store, uniqueSlug } from '../store/store';
import { enrichItems, parseMenuText, type RawItem } from '../ai/enrich';
import { HttpError, requireRole, signToken, tenant } from '../lib/auth';
import { aggregatePulse, analytics, cafeStatus, isDelayed } from '../domain';
import { pulseSummary } from '../ai/menu-ai';
import { emit } from '../realtime';
import { publicOrder } from './serialize';
import { updateOrder } from '../simulation';
import { wrap } from './customer';
import { config } from '../config';
import { nowIso, uid } from '../lib/util';
import type { MenuItem, OrderStatus } from '../types';

// ── Staff authentication (not tenant-scoped in the URL) ─────────────────────
export const staffAuth = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });

staffAuth.post('/staff/login', loginLimiter, wrap(async (req, res) => {
  const { email, password } = z.object({ email: z.string().email(), password: z.string().min(1).max(200) }).parse(req.body);
  const member = store.staff.find((s) => s.email.toLowerCase() === email.toLowerCase());
  if (!member || !(await bcrypt.compare(password, member.passwordHash))) throw new HttpError(401, 'Email or password is incorrect.');
  const cafe = store.cafeById(member.cafeId)!;
  res.json({
    token: signToken({ sub: member.id, cafeId: cafe.id, role: member.role }, '10h'),
    staff: { id: member.id, name: member.name, email: member.email, role: member.role },
    cafe: { slug: cafe.slug, name: cafe.name, location: cafe.location },
  });
}));


// ── Platform: café directory & self-serve onboarding ───────────────────────
staffAuth.get('/cafes', (_req, res) => {
  res.json({
    cafes: store.cafes.map((c) => ({
      slug: c.slug, name: c.name, tagline: c.tagline, location: c.location, openHours: c.openHours,
      items: store.menuFor(c.id).length, sample: c.slug === 'third-wave-sample',
    })),
  });
});

const signupLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many sign-ups from this network — try again later.' } });
const signupSchema = z.object({
  cafe: z.object({
    name: z.string().trim().min(2).max(60),
    location: z.string().trim().min(2).max(120),
    tagline: z.string().trim().max(120).default(''),
    openHours: z.string().trim().max(60).default('8:00 am – 10:00 pm'),
    tables: z.number().int().min(1).max(80).default(10),
    timezone: z.string().max(60).default('Asia/Kolkata'),
  }),
  owner: z.object({ name: z.string().trim().min(1).max(60), email: z.string().email().max(120), password: z.string().min(8).max(100) }),
});

staffAuth.post('/cafes', signupLimiter, wrap(async (req, res) => {
  const { cafe: c, owner } = signupSchema.parse(req.body);
  if (store.staff.some((s) => s.email === owner.email.toLowerCase())) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
  try { new Intl.DateTimeFormat('en', { timeZone: c.timezone }); } catch { throw new HttpError(400, 'Unknown time zone.'); }
  const cafe = addCafe({
    slug: uniqueSlug(c.name), name: c.name, tagline: c.tagline, location: c.location, openHours: c.openHours,
    currency: 'INR', timezone: c.timezone, baristasOnShift: 2, nowPlaying: 'House playlist', events: [],
  }, c.tables);
  const member = addStaff(cafe.id, owner.name, owner.email, await bcrypt.hash(owner.password, 10), 'admin');
  res.status(201).json({
    token: signToken({ sub: member.id, cafeId: cafe.id, role: 'admin' }, '10h'),
    staff: { id: member.id, name: member.name, email: member.email, role: member.role },
    cafe: { slug: cafe.slug, name: cafe.name, location: cafe.location },
  });
}));
staffAuth.get('/staff/demo-accounts', (_req, res) => {
  // Demo mode helper for presenters: shows seeded logins (never in production).
  if (process.env.NODE_ENV === 'production' && process.env.DEMO_SIMULATION === 'false') return res.json({ accounts: [] });
  const seeded = store.staff.filter((s) => s.email.endsWith('.demo'));
  // Public demos (e.g. for judges) can show the shared demo password; data is in-memory demo data.
  res.json({ accounts: seeded.map((s) => ({ email: s.email, role: s.role, cafe: store.cafeById(s.cafeId)?.name })), password: process.env.DEMO_SHOW_PASSWORD === 'true' ? config.demoStaffPassword : null });
});

// ── Tenant-scoped admin API: /api/cafes/:slug/admin/* ───────────────────────
const r = Router({ mergeParams: true });
r.use(tenant, requireRole('staff', 'admin'));
const adminOnly = requireRole('admin');

r.get('/overview', wrap(async (req, res) => {
  const c = req.cafe!;
  const p = aggregatePulse(c);
  res.json({ ...analytics(c), status: cafeStatus(c), pulse: { overall: p.overall, topics: p.topics, insights: p.insights } });
}));

r.get('/orders', (req, res) => {
  const c = req.cafe!;
  const since = Date.now() - 12 * 3600_000;
  const orders = store.ordersFor(c.id).filter((o) => Date.parse(o.createdAt) > since).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  res.json({ orders: orders.map(publicOrder), delayed: orders.filter(isDelayed).length });
});

const transitions: Record<OrderStatus, OrderStatus[]> = {
  placed: ['accepted', 'cancelled'], accepted: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'],
  ready: ['completed'], completed: [], cancelled: [],
};
r.patch('/orders/:id', (req, res) => {
  const o = store.order(req.cafe!.id, req.params.id);
  if (!o) throw new HttpError(404, 'Order not found.');
  const { status, extendMinutes } = z.object({ status: z.enum(['accepted', 'preparing', 'ready', 'completed', 'cancelled']).optional(), extendMinutes: z.number().int().min(1).max(30).optional() }).parse(req.body);
  if (extendMinutes) o.estimatedReadyAt = new Date(Math.max(Date.now(), Date.parse(o.estimatedReadyAt)) + extendMinutes * 60_000).toISOString();
  if (status) {
    if (!transitions[o.status].includes(status)) throw new HttpError(409, `Can't move an order from ${o.status} to ${status}.`);
    updateOrder(o, status);
  } else emit(o.cafeId, 'order.updated', publicOrder(o), { staff: true, sessionIds: [o.sessionId] });
  res.json({ order: publicOrder(o) });
});

// Menu management
const itemSchema = z.object({
  categoryId: z.string(),
  name: z.string().trim().min(2).max(60),
  price: z.number().int().min(0).max(100000),
  tagline: z.string().trim().max(120).default(''),
  description: z.string().trim().max(600).default(''),
  familiarAs: z.string().trim().max(160).optional(),
  ingredients: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  removable: z.array(z.string().max(80)).max(20).default([]),
  tasteNotes: z.array(z.string().trim().max(30)).max(6).default([]),
  sweetness: z.number().min(0).max(5).default(0),
  bitterness: z.number().min(0).max(5).default(0),
  spice: z.number().min(0).max(5).nullable().default(null),
  texture: z.string().max(80).default(''),
  temperature: z.enum(['hot', 'cold', 'room']).default('hot'),
  caffeine: z.enum(['none', 'low', 'medium', 'high']).default('none'),
  vegetarian: z.boolean().default(true),
  vegan: z.boolean().default(false),
  glutenFree: z.boolean().default(false),
  dairyFree: z.boolean().default(false),
  allergens: z.array(z.string().max(40)).max(14).default([]),
  prepMinutes: z.number().int().min(1).max(60).default(5),
  calories: z.number().int().min(0).max(3000).optional(),
  sizes: z.array(z.object({ label: z.string().max(40), priceDelta: z.number().int() })).max(5).default([]),
  customizations: z.array(z.object({ id: z.string().max(30), label: z.string().max(40), type: z.enum(['single', 'multi']), options: z.array(z.object({ label: z.string().max(60), priceDelta: z.number().int() })).max(10) })).max(6).default([]),
  art: z.object({ kind: z.enum(['cup', 'mug', 'iced', 'glass', 'plate', 'pastry', 'sandwich', 'bowl', 'cake']), color: z.string().regex(/^#[0-9a-f]{6}$/i), accent: z.string().regex(/^#[0-9a-f]{6}$/i) }).default({ kind: 'cup', color: '#79543D', accent: '#F4EBDD' }),
  // Demo: a resized data URL. Production: upload to Cloud Storage and store the URL.
  imageUrl: z.string().max(900_000).refine((s) => s === '' || s.startsWith('data:image/') || s.startsWith('https://'), 'Image must be an upload or https URL').optional(),
  available: z.boolean().default(true),
  featured: z.boolean().default(false),
});

const menuChanged = (cafeId: string) => emit(cafeId, 'menu.updated', { at: nowIso() }, { everyone: true });

r.get('/menu', (req, res) => res.json({ categories: store.categoriesFor(req.cafe!.id), items: store.menuFor(req.cafe!.id) }));

r.post('/menu', adminOnly, (req, res) => {
  const c = req.cafe!;
  const input = itemSchema.parse(req.body);
  if (!store.categoriesFor(c.id).some((x) => x.id === input.categoryId)) throw new HttpError(400, 'Unknown category.');
  const item: MenuItem = { ...input, imageUrl: input.imageUrl || undefined, id: `${c.id}-${uid().slice(0, 8)}`, cafeId: c.id, createdAt: nowIso() };
  store.saveItem(item);
  menuChanged(c.id);
  res.status(201).json({ item });
});

r.put('/menu/:id', adminOnly, (req, res) => {
  const c = req.cafe!;
  const prev = store.item(c.id, req.params.id);
  if (!prev) throw new HttpError(404, 'Item not found.');
  const input = itemSchema.parse(req.body);
  const item = store.saveItem({ ...prev, ...input, imageUrl: input.imageUrl || undefined });
  menuChanged(c.id);
  res.json({ item });
});

// Staff (not only admins) can flip availability and price during service.
r.patch('/menu/:id', (req, res) => {
  const c = req.cafe!;
  const item = store.item(c.id, req.params.id);
  if (!item) throw new HttpError(404, 'Item not found.');
  const patch = z.object({ available: z.boolean().optional(), price: z.number().int().min(0).max(100000).optional(), featured: z.boolean().optional() }).parse(req.body);
  if (patch.price !== undefined && req.auth!.role !== 'admin') throw new HttpError(403, 'Only admins can change prices.');
  Object.assign(item, patch);
  menuChanged(c.id);
  res.json({ item });
});

r.delete('/menu/:id', adminOnly, (req, res) => {
  if (!store.deleteItem(req.cafe!.id, req.params.id)) throw new HttpError(404, 'Item not found.');
  menuChanged(req.cafe!.id);
  res.status(204).end();
});

// Café intelligence & live pulse
r.get('/pulse', wrap(async (req, res) => {
  const c = req.cafe!;
  const p = aggregatePulse(c);
  const cached = store.summaries.get(c.id);
  const fresh = cached && Date.now() - Date.parse(cached.generatedAt) < 120_000 && req.query.refresh !== '1';
  const summary = fresh ? cached : { cafeId: c.id, ...(await pulseSummary(c, p)), generatedAt: nowIso() };
  store.summaries.set(c.id, summary);
  res.json({ ...p, summary, status: cafeStatus(c) });
}));

r.get('/intelligence', wrap(async (req, res) => {
  const c = req.cafe!;
  const a = analytics(c);
  const p = aggregatePulse(c);
  res.json({ ...a, pulse: p });
}));


// Menu import: paste text / CSV / JSON → enriched preview → commit.
const importLimiter = rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false });
r.post('/menu/import/preview', adminOnly, importLimiter, wrap(async (req, res) => {
  const { text } = z.object({ text: z.string().min(1).max(60_000) }).parse(req.body);
  let raws: RawItem[];
  try { raws = parseMenuText(text); } catch { throw new HttpError(400, 'We couldn’t read that. Paste one item per line (e.g. “Iced Latte ₹270”), a CSV with name,price,category, or JSON.'); }
  raws = raws.filter((x) => x.price > 0).slice(0, 200);
  if (!raws.length) throw new HttpError(400, 'No items with prices found. Put each item on its own line with a price, e.g. “Cappuccino ₹249”.');
  res.json({ items: await enrichItems(raws, req.cafe!.name) });
}));

r.post('/menu/import', adminOnly, (req, res) => {
  const { items, replace } = z.object({
    items: z.array(itemSchema.omit({ categoryId: true }).extend({ category: z.string().trim().min(1).max(40) })).min(1).max(200),
    replace: z.boolean().default(false),
  }).parse(req.body);
  const created = importItems(req.cafe!.id, items.map((i) => ({ ...i, imageUrl: i.imageUrl || undefined })), replace);
  menuChanged(req.cafe!.id);
  res.status(201).json({ created: created.length });
});
r.post('/demo/feedback-burst', adminOnly, (req, res) => {
  // Demo helper: inject a burst of "waiting" complaints to show early-warning insights.
  const c = req.cafe!;
  for (let i = 0; i < 4; i++) store.feedback.push({ id: uid(), cafeId: c.id, topic: 'waiting', reaction: i === 0 ? 2 : 1, comment: i === 0 ? 'Been waiting 18 minutes for a flat white' : undefined, createdAt: nowIso() });
  const p = aggregatePulse(c);
  emit(c.id, 'pulse.updated', { overall: p.overall, insights: p.insights }, { everyone: true });
  res.json({ ok: true });
});

export default r;
