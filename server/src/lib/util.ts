import { randomUUID, randomInt } from 'node:crypto';

export const uid = () => randomUUID();
export const nowIso = () => new Date().toISOString();
export const pick = <T>(arr: readonly T[]): T => arr[randomInt(arr.length)];
export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

const ADJ = ['Curious', 'Quiet', 'Sunny', 'Wandering', 'Cozy', 'Bold', 'Gentle', 'Witty', 'Dreamy', 'Mellow', 'Bright', 'Thoughtful'];
const NOUN = ['Cortado', 'Croissant', 'Bean', 'Macchiato', 'Biscotti', 'Chai', 'Mocha', 'Scone', 'Pour-over', 'Affogato', 'Ristretto', 'Muffin'];
export const coffeeAlias = () => `${pick(ADJ)} ${pick(NOUN)}`;

export const INTERESTS = [
  'Technology', 'Startups', 'Books', 'Art', 'Photography', 'Music', 'Gaming', 'Travel', 'Entrepreneurship', 'Design', 'Coffee', 'Writing',
] as const;

/** Hour (0–23) of a timestamp in a café's timezone. */
export function hourIn(iso: string | number | Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(iso));
  return Number(h);
}

export function startOfDayIn(timeZone: string): number {
  // Midnight "today" in the café timezone, as epoch ms.
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(now)
    .reduce<Record<string, string>>((a, p) => ((a[p.type] = p.value), a), {});
  const elapsed = (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000;
  return now.getTime() - elapsed;
}

export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
