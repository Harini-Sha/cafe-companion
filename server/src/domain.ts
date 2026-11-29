/** Café business logic: wait estimates, atmosphere, pulse aggregation, insights. */
import { config } from './config';
import { store } from './store/store';
import type { Cafe, Feedback, FeedbackTopic, Order } from './types';
import { clamp, hourIn, startOfDayIn } from './lib/util';

export const TOPICS: { id: FeedbackTopic; label: string; question: string }[] = [
  { id: 'atmosphere', label: 'Atmosphere', question: 'How is the atmosphere?' },
  { id: 'music', label: 'Music', question: 'Is the music comfortable?' },
  { id: 'waiting', label: 'Waiting', question: 'How is the waiting experience?' },
  { id: 'service', label: 'Service', question: 'Is the service good?' },
  { id: 'crowd', label: 'Crowd comfort', question: 'Is the café too crowded?' },
  { id: 'food', label: 'Food & drinks', question: 'How are your food and drinks?' },
];

const remainingPrep = (o: Order) => {
  const prep = Math.max(...o.items.map((i) => i.prepMinutes)) + o.items.length * 0.6;
  if (o.status === 'preparing' && o.preparingAt) return Math.max(1, prep - (Date.now() - Date.parse(o.preparingAt)) / 60_000);
  return prep;
};

/** Minutes of barista work queued ahead of a new order. */
export function queueMinutes(cafe: Cafe) {
  const load = store.activeOrders(cafe.id).reduce((s, o) => s + remainingPrep(o), 0);
  return load / Math.max(1, cafe.baristasOnShift);
}

export function estimateMinutes(cafe: Cafe, prepMinutes: number, itemCount: number) {
  const raw = prepMinutes + itemCount * 0.6 + queueMinutes(cafe) * 0.7 + 1;
  return Math.max(2, Math.round(raw * config.timeScale));
}

export function cafeStatus(cafe: Cafe) {
  const now = Date.now();
  const active = store.activeOrders(cafe.id).length;
  const lastHalfHour = store.ordersFor(cafe.id).filter((o) => now - Date.parse(o.createdAt) < 30 * 60_000).length;
  const guests = store.sessions.filter((s) => s.cafeId === cafe.id && now - Date.parse(s.lastSeenAt) < 90 * 60_000).length;
  const busy = clamp(active * 0.12 + lastHalfHour * 0.06 + guests * 0.03, 0, 1);
  const crowd = busy < 0.35 ? 'Calm' : busy < 0.7 ? 'Comfortably busy' : 'Buzzing';
  const pulse = aggregatePulse(cafe, 60);
  const atm = pulse.topics.find((t) => t.id === 'atmosphere');
  const mood = !atm || atm.count < 2 ? 'Cozy' : atm.score >= 75 ? 'Warm & relaxed' : atm.score >= 55 ? 'Easy-going' : 'A little hectic';
  return {
    crowd,
    busyness: Math.round(busy * 100),
    mood,
    nowPlaying: cafe.nowPlaying,
    waitMinutes: estimateMinutes(cafe, 4, 1),
    activeOrders: active,
    guestsDiscovering: store.sessions.filter((s) => s.cafeId === cafe.id && s.discoverable).length,
    sentiment: pulse.overall.score,
  };
}

const score = (fs: Feedback[]) => (fs.length ? Math.round((fs.reduce((s, f) => s + (f.reaction - 1) * 50, 0) / fs.length)) : 0);

export interface TopicStat {
  id: FeedbackTopic; label: string; question: string; count: number; great: number; okay: number; poor: number;
  score: number; recentScore: number | null; earlierScore: number | null;
}
export interface Insight { level: 'good' | 'watch' | 'act'; text: string; topic: FeedbackTopic }

export function aggregatePulse(cafe: Cafe, windowMinutes?: number) {
  const now = Date.now();
  const since = windowMinutes ? now - windowMinutes * 60_000 : startOfDayIn(cafe.timezone);
  const all = store.feedbackFor(cafe.id, since);
  const recent = all.filter((f) => now - Date.parse(f.createdAt) < 60 * 60_000);
  const earlier = all.filter((f) => { const a = now - Date.parse(f.createdAt); return a >= 60 * 60_000 && a < 240 * 60_000; });

  const topics: TopicStat[] = TOPICS.map((t) => {
    const fs = all.filter((f) => f.topic === t.id);
    const r = recent.filter((f) => f.topic === t.id);
    const e = earlier.filter((f) => f.topic === t.id);
    return {
      ...t,
      count: fs.length,
      great: fs.filter((f) => f.reaction === 3).length,
      okay: fs.filter((f) => f.reaction === 2).length,
      poor: fs.filter((f) => f.reaction === 1).length,
      score: score(fs),
      recentScore: r.length >= 2 ? score(r) : null,
      earlierScore: e.length >= 2 ? score(e) : null,
    };
  });

  const hours = new Map<number, Feedback[]>();
  for (const f of all) {
    const h = hourIn(f.createdAt, cafe.timezone);
    hours.set(h, [...(hours.get(h) ?? []), f]);
  }
  const timeline = [...hours.entries()].sort((a, b) => a[0] - b[0]).map(([h, fs]) => ({
    hour: h,
    label: `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`,
    score: score(fs),
    count: fs.length,
    waiting: score(fs.filter((f) => f.topic === 'waiting')) || null,
    atmosphere: score(fs.filter((f) => f.topic === 'atmosphere')) || null,
  }));

  const comments = all.filter((f) => f.comment).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12)
    .map((f) => ({ id: f.id, topic: f.topic, reaction: f.reaction, comment: f.comment!, createdAt: f.createdAt }));

  return {
    overall: { score: score(all), count: all.length, great: all.filter((f) => f.reaction === 3).length, okay: all.filter((f) => f.reaction === 2).length, poor: all.filter((f) => f.reaction === 1).length },
    topics,
    timeline,
    comments,
    insights: ruleInsights(topics),
  };
}

export type PulseAggregate = ReturnType<typeof aggregatePulse>;

/** Plain-language signals that need no AI: trend changes per topic. */
function ruleInsights(topics: TopicStat[]): Insight[] {
  const out: Insight[] = [];
  for (const t of topics) {
    if (t.recentScore == null) continue;
    const drop = t.earlierScore != null ? t.earlierScore - t.recentScore : 0;
    if (t.id === 'waiting' && (t.recentScore < 50 || drop >= 15)) out.push({ level: 'act', topic: t.id, text: 'Customers are reporting longer-than-usual waiting times.' });
    else if (t.id === 'music' && drop >= 10) out.push({ level: 'watch', topic: t.id, text: 'Music volume satisfaction has decreased in the last hour.' });
    else if (t.id === 'crowd' && t.recentScore < 50) out.push({ level: 'watch', topic: t.id, text: 'Guests are finding it hard to get comfortable seating.' });
    else if (t.id === 'service' && t.recentScore < 55) out.push({ level: 'act', topic: t.id, text: 'Service satisfaction has dipped — check on the floor team.' });
    else if (t.id === 'atmosphere' && t.recentScore >= 70) out.push({ level: 'good', topic: t.id, text: 'Most customers are enjoying the atmosphere today.' });
    else if (drop >= 20) out.push({ level: 'watch', topic: t.id, text: `${t.label} feedback has dropped noticeably in the last hour.` });
  }
  const order = { act: 0, watch: 1, good: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

export function isDelayed(o: Order) {
  return (o.status === 'placed' || o.status === 'accepted' || o.status === 'preparing') && Date.now() > Date.parse(o.estimatedReadyAt);
}

/** Owner analytics for "today". */
export function analytics(cafe: Cafe) {
  const sod = startOfDayIn(cafe.timezone);
  const today = store.ordersFor(cafe.id).filter((o) => Date.parse(o.createdAt) >= sod && o.status !== 'cancelled');
  const revenue = today.reduce((s, o) => s + o.total, 0);
  const done = today.filter((o) => o.readyAt);
  const waits = done.map((o) => (Date.parse(o.readyAt!) - Date.parse(o.createdAt)) / 60_000);
  const avgWait = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0;

  const byHour = new Map<number, { orders: number; revenue: number; wait: number[] }>();
  for (const o of today) {
    const h = hourIn(o.createdAt, cafe.timezone);
    const b = byHour.get(h) ?? { orders: 0, revenue: 0, wait: [] };
    b.orders++; b.revenue += o.total;
    if (o.readyAt) b.wait.push((Date.parse(o.readyAt) - Date.parse(o.createdAt)) / 60_000);
    byHour.set(h, b);
  }
  const hours = [...byHour.entries()].sort((a, b) => a[0] - b[0]).map(([h, b]) => ({
    hour: h, label: `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`, orders: b.orders, revenue: b.revenue,
    avgWait: b.wait.length ? Math.round((b.wait.reduce((x, y) => x + y, 0) / b.wait.length) * 10) / 10 : null,
  }));

  const counts = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of today) for (const i of o.items) {
    const c = counts.get(i.menuItemId) ?? { name: i.name, qty: 0, revenue: 0 };
    c.qty += i.quantity; c.revenue += i.lineTotal; counts.set(i.menuItemId, c);
  }
  const popular = [...counts.entries()].map(([id, c]) => ({ id, ...c })).sort((a, b) => b.qty - a.qty).slice(0, 8);

  const asked = new Map<string, number>();
  for (const q of store.questions.filter((x) => x.cafeId === cafe.id && x.itemId)) asked.set(q.itemId!, (asked.get(q.itemId!) ?? 0) + 1);
  const mostAsked = [...asked.entries()].map(([id, n]) => ({ id, name: store.item(cafe.id, id)?.name ?? 'Removed item', questions: n }))
    .sort((a, b) => b.questions - a.questions).slice(0, 6);

  const interests = new Map<string, number>();
  for (const s of store.sessions.filter((x) => x.cafeId === cafe.id && x.discoverable)) for (const i of s.interests) interests.set(i, (interests.get(i) ?? 0) + 1);

  const peak = [...hours].sort((a, b) => b.orders - a.orders)[0];
  const pulse = aggregatePulse(cafe);
  return {
    kpis: {
      orders: today.length,
      revenue,
      avgOrderValue: today.length ? Math.round(revenue / today.length) : 0,
      avgWait: Math.round(avgWait * 10) / 10,
      satisfaction: pulse.overall.score,
      feedbackCount: pulse.overall.count,
      activeOrders: store.activeOrders(cafe.id).length,
      delayed: store.activeOrders(cafe.id).filter(isDelayed).length,
    },
    hours,
    peakHour: peak?.label ?? null,
    popular,
    mostAsked,
    interests: [...interests.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  };
}
