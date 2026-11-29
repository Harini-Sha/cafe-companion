/**
 * Tiny, dependency-free physics for the falling-bean hero.
 * Kept pure (plain numbers, no three.js) so it can be unit-tested headlessly.
 */
export const GRAVITY = -5.6; // slower than real life — dreamy, easy to follow
export const CUP_Y = -0.55;
export const SURFACE_Y = CUP_Y + 0.93;
export const RIM_Y = CUP_Y + 1.06;
export const INNER_R = 0.84;
export const RIM_R = 1.0;
export const SAUCER_Y = CUP_Y;
export const SAUCER_R = 1.5;
export const FLOOR_Y = -0.64;

export type BeanState = 'waiting' | 'falling' | 'sinking' | 'resting' | 'fading';
export interface Vec { x: number; y: number; z: number }
export interface Bean { p: Vec; v: Vec; r: Vec; w: Vec; state: BeanState; t: number; scale: number; size: number }

export const newBean = (): Bean => ({ p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, r: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, state: 'waiting', t: 0, scale: 1, size: 1 });

export function spawn(b: Bean, delay: number, aimCup = Math.random() < 0.62, rnd = Math.random) {
  const ang = rnd() * Math.PI * 2;
  const rad = aimCup ? rnd() * 0.55 : 1.08 + rnd() * 0.75;
  b.p = { x: Math.cos(ang) * rad, y: 3.4 + rnd() * 1.2, z: Math.sin(ang) * rad * 0.8 };
  b.v = { x: (rnd() - 0.5) * 0.25, y: -0.4 - rnd() * 0.6, z: (rnd() - 0.5) * 0.25 };
  b.r = { x: rnd() * 6, y: rnd() * 6, z: rnd() * 6 };
  b.w = { x: (rnd() - 0.5) * 6, y: (rnd() - 0.5) * 6, z: (rnd() - 0.5) * 6 };
  b.state = 'waiting';
  b.t = delay;
  b.scale = 1;
  b.size = 0.85 + rnd() * 0.35;
}

/** Advance one bean by dt seconds. Calls onSplash when it lands in the coffee. */
export function step(b: Bean, dt: number, onSplash: (x: number, z: number, power: number) => void) {
  switch (b.state) {
    case 'waiting':
      b.t -= dt;
      if (b.t <= 0) b.state = 'falling';
      return;
    case 'falling': {
      b.v.y += GRAVITY * dt;
      b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;
      b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
      const r = Math.hypot(b.p.x, b.p.z);
      if (r < INNER_R && b.p.y <= SURFACE_Y + 0.05 && b.v.y < 0) {
        b.state = 'sinking'; b.t = 0;
        onSplash(b.p.x, b.p.z, Math.min(1.2, -b.v.y / 4));
      } else if (r >= INNER_R && r <= RIM_R + 0.06 && b.p.y <= RIM_Y + 0.05 && b.p.y > RIM_Y - 0.2 && b.v.y < 0) {
        // Clipped the rim: knock it outward.
        b.v.y = -b.v.y * 0.35;
        b.v.x += (b.p.x / r) * 1.1; b.v.z += (b.p.z / r) * 1.1;
        b.w.x *= 1.4; b.w.y *= 1.4; b.w.z *= 1.4;
      } else {
        const ground = r <= SAUCER_R ? SAUCER_Y + 0.08 : FLOOR_Y + 0.07;
        if (b.p.y <= ground && b.v.y < 0) {
          b.p.y = ground;
          b.v.y = -b.v.y * 0.32;
          b.v.x *= 0.55; b.v.z *= 0.55;
          b.w.x *= 0.5; b.w.y *= 0.5; b.w.z *= 0.5;
          if (Math.abs(b.v.y) < 0.35) { b.state = 'resting'; b.t = 0; b.r.x = Math.PI / 2; b.v = { x: 0, y: 0, z: 0 }; }
        }
      }
      if (b.p.y < -3) spawn(b, 0.5);
      return;
    }
    case 'sinking':
      b.t += dt;
      b.p.y -= dt * 0.35;
      b.scale = Math.max(0, 1 - b.t / 0.45);
      if (b.t > 0.45) spawn(b, 0.6 + Math.random() * 1.6);
      return;
    case 'resting':
      b.t += dt;
      b.r.y += dt * 0.05;
      if (b.t > 2.6) { b.state = 'fading'; b.t = 0; }
      return;
    case 'fading':
      b.t += dt;
      b.scale = Math.max(0, 1 - b.t / 0.6);
      if (b.t > 0.6) spawn(b, 0.3 + Math.random() * 1.5);
  }
}

/** Pour: drop up to n idle beans straight into the cup. */
export function pour(beans: Bean[], n = 5) {
  let k = 0;
  for (const b of beans) {
    if (k >= n || b.state === 'falling' || b.state === 'sinking') continue;
    spawn(b, k * 0.09, true);
    b.p.y = 2.6 + k * 0.15;
    k++;
  }
  return k;
}
