/**
 * Demo data store.
 *
 * Every record carries a `cafeId` and every query is scoped by it — the same
 * tenant-isolation rule the Prisma schema enforces with composite indexes.
 * This in-memory implementation powers demo mode (no DATABASE_URL); the
 * Prisma-backed store implements the same surface (see docs/ARCHITECTURE.md).
 */
import bcrypt from 'bcryptjs';
import type {
  Cafe, CafeSession, CafeTable, ConnectionRequest, Feedback, MenuCategory, MenuItem, MenuQuestion, Order, OrderStatus,
  SentimentSummary, StaffMember, User,
} from '../types';
import { seedCategories, seedMenu, seedMiniMenu } from './seed-menu';
import { THIRD_WAVE_CAFE, THIRD_WAVE_SAMPLE_MENU } from './seed-thirdwave';
import { enrichByKnowledge, parseMenuText } from '../ai/enrich';
import { coffeeAlias, minutesFromNow, nowIso, pick, rand, startOfDayIn, uid } from '../lib/util';
import { config } from '../config';

class Store {
  cafes: Cafe[] = [];
  tables: CafeTable[] = [];
  categories: MenuCategory[] = [];
  items: MenuItem[] = [];
  orders: Order[] = [];
  sessions: CafeSession[] = [];
  connections: ConnectionRequest[] = [];
  feedback: Feedback[] = [];
  users: User[] = [];
  staff: StaffMember[] = [];
  questions: MenuQuestion[] = [];
  summaries = new Map<string, SentimentSummary>();
  private orderSeq = new Map<string, number>();

  // ── Cafés ────────────────────────────────────────────────────────────────
  cafeBySlug(slug: string) { return this.cafes.find((c) => c.slug === slug); }
  cafeById(id: string) { return this.cafes.find((c) => c.id === id); }
  tablesFor(cafeId: string) { return this.tables.filter((t) => t.cafeId === cafeId); }

  // ── Menu ─────────────────────────────────────────────────────────────────
  categoriesFor(cafeId: string) { return this.categories.filter((c) => c.cafeId === cafeId).sort((a, b) => a.sort - b.sort); }
  menuFor(cafeId: string) { return this.items.filter((i) => i.cafeId === cafeId); }
  item(cafeId: string, id: string) { return this.items.find((i) => i.cafeId === cafeId && i.id === id); }
  saveItem(item: MenuItem) {
    const idx = this.items.findIndex((i) => i.id === item.id && i.cafeId === item.cafeId);
    if (idx >= 0) this.items[idx] = item; else this.items.push(item);
    return item;
  }
  deleteItem(cafeId: string, id: string) {
    const before = this.items.length;
    this.items = this.items.filter((i) => !(i.cafeId === cafeId && i.id === id));
    return this.items.length < before;
  }

  // ── Sessions ─────────────────────────────────────────────────────────────
  createSession(cafeId: string, input: Partial<CafeSession>): CafeSession {
    const s: CafeSession = {
      id: uid(), cafeId, mode: 'dine_in', createdAt: nowIso(), lastSeenAt: nowIso(), alias: coffeeAlias(),
      discoverable: false, interests: [], ...input,
    };
    this.sessions.push(s);
    return s;
  }
  session(cafeId: string, id: string) { return this.sessions.find((s) => s.cafeId === cafeId && s.id === id); }

  // ── Orders ───────────────────────────────────────────────────────────────
  nextOrderCode(cafeId: string) {
    const n = (this.orderSeq.get(cafeId) ?? 0) + 1;
    this.orderSeq.set(cafeId, n);
    return `${String.fromCharCode(65 + Math.floor(n / 100) % 26)}${String(n % 100).padStart(2, '0')}`;
  }
  ordersFor(cafeId: string) { return this.orders.filter((o) => o.cafeId === cafeId); }
  order(cafeId: string, id: string) { return this.orders.find((o) => o.cafeId === cafeId && o.id === id); }
  activeOrders(cafeId: string) {
    return this.ordersFor(cafeId).filter((o) => o.status === 'placed' || o.status === 'accepted' || o.status === 'preparing');
  }
  setStatus(order: Order, status: OrderStatus) {
    order.status = status;
    const t = nowIso();
    if (status === 'accepted') order.acceptedAt = t;
    if (status === 'preparing') { order.preparingAt = t; order.acceptedAt ??= t; }
    if (status === 'ready') { order.readyAt = t; order.preparingAt ??= t; order.acceptedAt ??= t; }
    if (status === 'completed') { order.completedAt = t; order.readyAt ??= t; }
    return order;
  }

  // ── Feedback ─────────────────────────────────────────────────────────────
  feedbackFor(cafeId: string, sinceMs = 0) {
    return this.feedback.filter((f) => f.cafeId === cafeId && Date.parse(f.createdAt) >= sinceMs);
  }

  // ── Connect ──────────────────────────────────────────────────────────────
  connectionsFor(cafeId: string, sessionId: string) {
    return this.connections.filter((c) => c.cafeId === cafeId && (c.fromSessionId === sessionId || c.toSessionId === sessionId));
  }
}

export const store = new Store();

// ── Seeding ──────────────────────────────────────────────────────────────────

const BOT_PROFILES: { interests: string[]; vibe: string }[] = [
  { interests: ['Startups', 'Technology', 'Design'], vibe: 'Sketching a product idea' },
  { interests: ['Photography', 'Travel', 'Art'], vibe: 'Editing photos from a weekend trip' },
  { interests: ['Books', 'Writing', 'Coffee'], vibe: 'Halfway through a novel' },
  { interests: ['Music', 'Gaming', 'Technology'], vibe: 'Open to a chat' },
  { interests: ['Entrepreneurship', 'Startups', 'Books'], vibe: 'Planning next quarter' },
  { interests: ['Art', 'Design', 'Photography'], vibe: 'Doodling in a sketchbook' },
  { interests: ['Travel', 'Coffee', 'Music'], vibe: 'Just landed in the city' },
  { interests: ['Gaming', 'Technology', 'Startups'], vibe: 'Debugging something stubborn' },
];

const COMMENTS: Record<string, string[]> = {
  atmosphere: ['Love the warm lighting', 'So cozy by the window', 'Lovely plants and quiet corners', 'Feels calm even when busy'],
  music: ['Music is a little loud near the counter', 'Great playlist today', 'Could be a bit softer', 'Love the jazz'],
  waiting: ['Took a while for my latte', 'Wait was longer than usual', 'Quick today!', 'Order took about 15 minutes'],
  service: ['Barista explained the menu nicely', 'Very friendly staff', 'Super helpful with allergies'],
  crowd: ['Hard to find a seat at noon', 'Comfortable, not too packed', 'Busy but okay'],
  food: ['Shakshuka was excellent', 'Croissant was perfectly flaky', 'Cheesecake is a must'],
};

const ZONED_TABLES = ['W1', 'W2', 'W3', 'C1', 'C2', 'C3', 'C4', 'G1', 'G2', 'B1'];

export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 40) || 'cafe';
export function uniqueSlug(name: string) {
  const base = slugify(name);
  let slug = base, n = 2;
  while (store.cafeBySlug(slug)) slug = `${base}-${n++}`;
  return slug;
}

/** Creates a tenant: the café and its tables. */
export function addCafe(c: Omit<Cafe, 'id'>, tableCount?: number) {
  // Stable ids so issued tokens survive a demo-server restart.
  const cafe: Cafe = { id: `cafe_${c.slug}`, ...c };
  store.cafes.push(cafe);
  const labels = tableCount ? Array.from({ length: tableCount }, (_, i) => `T${i + 1}`) : ZONED_TABLES;
  labels.forEach((label, i) => store.tables.push({
    id: uid(), cafeId: cafe.id, label, seats: label.startsWith('B') ? 8 : i % 2 ? 2 : 4,
    zone: label.startsWith('W') ? 'Window' : label.startsWith('G') ? 'Garden' : label.startsWith('B') ? 'Community Bar' : label.startsWith('C') ? 'Centre' : 'Main floor',
  }));
  return cafe;
}

export function addStaff(cafeId: string, name: string, email: string, passwordHash: string, role: 'staff' | 'admin') {
  const s = { id: uid(), cafeId, name, email: email.toLowerCase(), role, passwordHash };
  store.staff.push(s);
  return s;
}

/** Saves imported/enriched items, creating categories by name. */
export function importItems(cafeId: string, drafts: (Omit<MenuItem, 'id' | 'cafeId' | 'categoryId' | 'createdAt'> & { category: string })[], replace = false) {
  if (replace) {
    store.items = store.items.filter((i) => i.cafeId !== cafeId);
    store.categories = store.categories.filter((c) => c.cafeId !== cafeId);
  }
  const created: MenuItem[] = [];
  for (const d of drafts) {
    const catSlug = slugify(d.category || 'Menu');
    let cat = store.categoriesFor(cafeId).find((c) => c.slug === catSlug);
    if (!cat) {
      cat = { id: `${cafeId}-${catSlug}`, cafeId, slug: catSlug, name: d.category || 'Menu', blurb: '', sort: store.categoriesFor(cafeId).length + 1 };
      store.categories.push(cat);
    }
    const { category: _c, ...rest } = d as typeof d & { confidence?: string; source?: string };
    delete (rest as Record<string, unknown>).confidence;
    delete (rest as Record<string, unknown>).source;
    let id = `${cafeId}-${slugify(d.name)}`;
    if (store.item(cafeId, id)) id = `${id}-${uid().slice(0, 4)}`;
    const item: MenuItem = { ...rest, id, cafeId, categoryId: cat.id, createdAt: nowIso() };
    store.items.push(item);
    created.push(item);
  }
  return created;
}

function seedDemoStaff(cafe: Cafe) {
  const hash = bcrypt.hashSync(config.demoStaffPassword, 10);
  const domain = cafe.slug.replace(/-/g, '');
  addStaff(cafe.id, 'Meera (Owner)', `owner@${domain}.demo`, hash, 'admin');
  addStaff(cafe.id, 'Arjun (Barista)', `barista@${domain}.demo`, hash, 'staff');
}

function seedHistory(cafe: Cafe) {
  const items = store.menuFor(cafe.id);
  // Featured items and drinks sell more often.
  const weighted = items.flatMap((m) => Array((m.featured ? 4 : 1) + (['cup', 'mug', 'iced', 'glass'].includes(m.art.kind) ? 2 : 0)).fill(m) as MenuItem[]);

  const now = Date.now();
  // Simulated guests who opted in to Connect.
  for (const p of BOT_PROFILES) {
    store.createSession(cafe.id, { discoverable: true, interests: p.interests, vibe: p.vibe, isSimulated: true, tableLabel: pick(['W1', 'C2', 'G1', 'B1']) });
  }

  // Orders since opening (7:30am café time), capped at ~9.5 hours.
  const sinceOpen = (now - (startOfDayIn(cafe.timezone) + 7.5 * 3600_000)) / 3600_000;
  const span = sinceOpen > 1.5 ? Math.min(9.5, sinceOpen) : 9.5;
  for (let k = 0; k < 64; k++) {
    const hoursAgo = 0.3 + (Math.random() + Math.random()) / 2 * (span - 0.3);
    const created = now - hoursAgo * 3600_000;
    const lines = Array.from({ length: 1 + Math.floor(Math.random() * 2.2) }, () => pick(weighted));
    const prep = Math.max(...lines.map((l) => l.prepMinutes));
    const waitMin = prep + rand(2, hoursAgo < 1.2 ? 14 : 7);
    const order = buildOrder(cafe.id, lines, created, true);
    order.status = 'completed';
    order.acceptedAt = new Date(created + 60_000).toISOString();
    order.preparingAt = new Date(created + 120_000).toISOString();
    order.readyAt = new Date(created + waitMin * 60_000).toISOString();
    order.completedAt = new Date(created + (waitMin + 2) * 60_000).toISOString();
    order.estimatedReadyAt = new Date(created + (prep + 4) * 60_000).toISOString();
    order.payment.status = 'paid';
  }

  // Voluntary feedback across the day. Waiting dips in the last hour; music softens.
  for (let k = 0; k < 90; k++) {
    const minsAgo = Math.random() * Math.min(480, span * 60);
    const topic = pick(['atmosphere', 'atmosphere', 'music', 'waiting', 'service', 'crowd', 'food'] as const);
    let p = 0.72;
    if (topic === 'waiting') p = minsAgo < 70 ? 0.25 : 0.62;
    if (topic === 'music') p = minsAgo < 120 ? 0.4 : 0.7;
    if (topic === 'atmosphere') p = 0.85;
    if (topic === 'crowd') p = minsAgo > 180 && minsAgo < 300 ? 0.35 : 0.65;
    const r = Math.random();
    const reaction = r < p ? 3 : r < p + (1 - p) * 0.55 ? 2 : 1;
    const comment = Math.random() < 0.35 ? pick(COMMENTS[topic]) : undefined;
    store.feedback.push({ id: uid(), cafeId: cafe.id, topic, reaction: reaction as 1 | 2 | 3, comment, createdAt: new Date(now - minsAgo * 60_000).toISOString() });
  }

  // A clear recent story for demos: waits creeping up, music a touch loud.
  const recentStory: [Feedback['topic'], 1 | 2 | 3, number, string?][] = [
    ['waiting', 1, 8, 'Wait was longer than usual'], ['waiting', 2, 15], ['waiting', 1, 24, 'Took a while for my latte'], ['waiting', 3, 31],
    ['waiting', 1, 44], ['music', 2, 12, 'Music is a little loud near the counter'], ['music', 1, 35], ['music', 3, 52],
    ['atmosphere', 3, 6, 'So cozy by the window'], ['atmosphere', 3, 19], ['atmosphere', 3, 40], ['service', 3, 10, 'Barista explained the menu nicely'], ['service', 3, 28],
  ];
  for (const [topic, reaction, minsAgo, comment] of recentStory) {
    store.feedback.push({ id: uid(), cafeId: cafe.id, topic, reaction, comment, createdAt: new Date(now - minsAgo * 60_000).toISOString() });
  }

  for (let k = 0; k < 40; k++) {
    const m = pick(weighted);
    store.questions.push({ cafeId: cafe.id, itemId: m.id, kind: pick(['what', 'sweet', 'inside', 'similar']), at: new Date(now - Math.random() * 6 * 3600_000).toISOString() });
  }
}

export function buildOrder(cafeId: string, lines: MenuItem[], createdMs = Date.now(), simulated = false): Order {
  const items = lines.map((m) => ({
    id: uid(), menuItemId: m.id, name: m.name, size: m.sizes[0]?.label, options: [], removed: [], quantity: 1,
    unitPrice: m.price, lineTotal: m.price, prepMinutes: m.prepMinutes,
  }));
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  const tax = Math.round(subtotal * 0.05);
  const order: Order = {
    id: uid(), cafeId, code: store.nextOrderCode(cafeId), sessionId: 'walk-in', items, mode: pick(['dine_in', 'dine_in', 'takeaway']),
    tableLabel: undefined, status: 'placed', subtotal, tax, total: subtotal + tax,
    payment: { id: uid(), method: 'pay_at_counter', status: 'pending', amount: subtotal + tax, createdAt: new Date(createdMs).toISOString() },
    createdAt: new Date(createdMs).toISOString(), estimatedReadyAt: minutesFromNow(8), isSimulated: simulated,
  };
  store.orders.push(order);
  return order;
}

export function seed() {
  // 1) Sample café modelled on Third Wave Coffee — seeded through the same
  //    import + enrichment pipeline that any café uses to onboard its menu.
  const tw = addCafe({ ...THIRD_WAVE_CAFE, currency: 'INR', timezone: 'Asia/Kolkata', baristasOnShift: 3, events: [
    { id: uid(), title: 'Brew bar demo', time: 'Daily, 5:00 pm', blurb: 'Watch a pour-over being brewed and taste the difference.' },
    { id: uid(), title: 'Work-friendly corner', time: 'All day', blurb: 'Power sockets and quiet tables by the back wall.' },
  ] });
  const drafts = parseMenuText(THIRD_WAVE_SAMPLE_MENU).map(enrichByKnowledge);
  for (const d of drafts) d.featured = /Classic Cold Brew|Iced French Vanilla Latte|Hot Toffee Nut Latte|Butter Croissant|Iced Japanese Matcha/.test(d.name);
  importItems(tw.id, drafts);
  seedDemoStaff(tw);
  seedHistory(tw);

  // 2) Hand-written demo café with richer descriptions.
  const eb = addCafe({
    slug: 'ember-and-bean', name: 'Ember & Bean', tagline: 'Slow coffee, warm corners.',
    location: '12th Main, Indiranagar, Bengaluru', openHours: '7:30 am – 11:00 pm', currency: 'INR', timezone: 'Asia/Kolkata',
    baristasOnShift: 3, nowPlaying: 'Lo-fi jazz · Nujabes radio',
    events: [
      { id: uid(), title: 'Latte art corner', time: 'Every hour at :30', blurb: 'Watch the barista pour a rosetta at the bar.' },
      { id: uid(), title: 'Book swap shelf', time: 'All day', blurb: 'Leave a book, take a book — by the window seats.' },
      { id: uid(), title: 'Acoustic evening', time: 'Today, 7:00 pm', blurb: 'Soft live guitar on the garden deck.' },
    ],
  });
  store.categories.push(...seedCategories(eb.id));
  store.items.push(...seedMenu(eb.id));
  seedDemoStaff(eb);
  seedHistory(eb);

  // 3) A tiny third tenant to demonstrate isolation.
  const dw = addCafe({ slug: 'driftwood-coffee', name: 'Driftwood Coffee', tagline: 'A tiny bar by the sea.', location: 'Anjuna, Goa', openHours: '8:00 am – 6:00 pm', currency: 'INR', timezone: 'Asia/Kolkata', baristasOnShift: 1, nowPlaying: 'Bossa nova', events: [] }, 6);
  store.categories.push(...seedCategories(dw.id));
  store.items.push(...seedMiniMenu(dw.id));
  seedDemoStaff(dw);
}
