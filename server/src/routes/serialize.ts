import { createHash } from 'node:crypto';
import type { CafeSession, Order } from '../types';
import { isDelayed } from '../domain';

/** Opaque, stable id for a Connect profile — never the session id itself. */
export const profileId = (s: CafeSession) => createHash('sha256').update(`profile:${s.id}`).digest('hex').slice(0, 16);

export function publicOrder(o: Order) {
  const { sessionId: _s, userId: _u, isSimulated: _sim, ...rest } = o;
  return { ...rest, delayed: isDelayed(o) };
}

/** What other guests may see. Never includes table, session id or real identity. */
export function publicProfile(s: CafeSession, viewer: CafeSession) {
  return {
    id: profileId(s),
    alias: s.alias,
    vibe: s.vibe ?? null,
    interests: s.interests,
    shared: s.interests.filter((i) => viewer.interests.includes(i)),
  };
}
