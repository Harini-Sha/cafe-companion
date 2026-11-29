/**
 * Physics + timeline for the hero coffee-making scene. Pure numbers, no three.js,
 * so it can be tested headlessly. Units: the table is y = 0, the cup sits at the
 * origin; one unit ≈ 4.5 cm (cup ≈ 9 cm wide, a bean ≈ 1.1 cm long).
 */

// ── Scene geometry (shared with the renderer) ──────────────────────────────
export const SAUCER_R = 1.38;
export const SAUCER_TOP = 0.085;
export const CUP_BASE = SAUCER_TOP; // cup stands on the saucer
export const RIM_R = 1.0; // outer radius at the rim
export const RIM_Y = CUP_BASE + 1.18;
export const SPOUT_Y = 3.55; // tip of the portafilter spout
export const BEAN_REST_H = 0.042; // half-thickness when lying on the table

// ── Loop timeline (seconds) ────────────────────────────────────────────────
export const CYCLE = 13;
export const T = { streamOn: 0.6, pourStart: 1.0, pourEnd: 7.6, streamOff: 8.2, swapStart: 10.4, liftEnd: 12.0, lowerStart: 11.2 };
export const LEVEL_MIN = 0.06; // fraction of cup height
export const LEVEL_MAX = 0.84;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

/** Where we are in the loop for a given absolute time. */
export function timeline(t: number) {
  const c = ((t % (CYCLE * 2)) + CYCLE * 2) % (CYCLE * 2);
  const cycleIndex = Math.floor(c / CYCLE); // 0 or 1 → which of the two cups is "current"
  const lt = c - cycleIndex * CYCLE;
  // Fill level of the current cup: slow at the start (stream finds its footing), easing out near full.
  const fill = lt < T.pourStart ? 0 : lt < T.pourEnd ? easeInOut(clamp01((lt - T.pourStart) / (T.pourEnd - T.pourStart))) : 1;
  const level = fill === 0 ? 0 : LEVEL_MIN + (LEVEL_MAX - LEVEL_MIN) * fill;
  // Stream: head travels down from the spout; tail detaches when the pour stops.
  const fallTime = T.pourStart - T.streamOn;
  const head = lt < T.streamOn ? 0 : clamp01((lt - T.streamOn) / fallTime); // 0 = at spout, 1 = reached cup
  const tail = lt < T.pourEnd ? 0 : clamp01((lt - T.pourEnd) / (T.streamOff - T.pourEnd));
  const streamVisible = lt >= T.streamOn && lt < T.streamOff;
  // Thinner as the shot finishes ("blonding"), like a real espresso pour.
  const streamWidth = lt < T.pourEnd - 1.5 ? 1 : Math.max(0.35, 1 - (lt - (T.pourEnd - 1.5)) / 2.2);
  // Swap: the full cup lifts up and away; a fresh one is set down.
  const lift = clamp01((lt - T.swapStart) / (T.liftEnd - T.swapStart));
  const lower = lt < T.lowerStart ? 0 : clamp01((lt - T.lowerStart) / (CYCLE - T.lowerStart));
  // Steam builds as the cup fills, strongest at rest.
  const steam = clamp01(fill * 0.7 + (lt > T.pourEnd ? clamp01((lt - T.pourEnd) / 1.5) * 0.3 : 0)) * (1 - lift);
  return { lt, cycleIndex, level, fill, head, tail, streamVisible, streamWidth, lift: easeInOut(lift), lower: easeOutCubic(lower), steam, cupResting: lt < T.swapStart };
}

/** Inner radius of the cup at a height fraction (0 = inside bottom, 1 = rim). */
export function innerRadiusAt(f: number) {
  // Matches the cup lathe profile: narrow foot, bowl widening toward the rim.
  const pts: [number, number][] = [[0, 0.5], [0.15, 0.66], [0.35, 0.77], [0.6, 0.85], [0.85, 0.9], [1, 0.92]];
  for (let i = 1; i < pts.length; i++) {
    if (f <= pts[i][0]) { const [f0, r0] = pts[i - 1], [f1, r1] = pts[i]; return r0 + ((f - f0) / (f1 - f0)) * (r1 - r0); }
  }
  return 0.92;
}
export const INNER_BOTTOM = CUP_BASE + 0.14; // inside floor of the cup
export const INNER_HEIGHT = RIM_Y - 0.04 - INNER_BOTTOM;
export const surfaceY = (level: number) => INNER_BOTTOM + level * INNER_HEIGHT;

// ── Falling beans ──────────────────────────────────────────────────────────
export type BeanState = 'wait' | 'fly' | 'rest' | 'fade';
export interface Bean {
  p: [number, number, number]; v: [number, number, number];
  r: [number, number, number]; w: [number, number, number];
  target: [number, number, number]; // resting orientation
  state: BeanState; t: number; restFor: number; scale: number; size: number; shade: number; bounces: number;
}

export const newBean = (): Bean => ({ p: [0, 0, 0], v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0], target: [0, 0, 0], state: 'wait', t: 0, restFor: 6, scale: 1, size: 1, shade: 0, bounces: 0 });

export function spawnBean(b: Bean, delay: number, rnd = Math.random) {
  // Enter from the upper-right edge, tossed slightly up and to the left so the path is a soft arc.
  b.p = [2.7 + rnd() * 1.1, 4.5 + rnd() * 1.0, -0.9 + rnd() * 1.6];
  b.v = [-(0.55 + rnd() * 0.7), 0.35 + rnd() * 0.9, (rnd() - 0.5) * 0.35];
  b.r = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  b.w = [(rnd() - 0.5) * 9, (rnd() - 0.5) * 6, (rnd() - 0.5) * 9];
  const creaseUp = rnd() < 0.6;
  b.target = [creaseUp ? Math.PI : 0, rnd() * 6.28, 0];
  b.state = 'wait'; b.t = delay; b.scale = 1; b.size = 0.88 + rnd() * 0.26; b.restFor = 4.5 + rnd() * 4.5; b.bounces = 0;
}

const GRAVITY = -7.2; // a touch under real scale-gravity: believable but easy on the eye
const wrapToward = (a: number, target: number) => { let d = (target - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/** Advance one bean. `cupSolid` is false while the cup is being swapped (it's in the air). */
export function stepBean(b: Bean, dt: number, cupSolid: boolean, rnd = Math.random) {
  switch (b.state) {
    case 'wait':
      b.t -= dt; if (b.t <= 0) b.state = 'fly';
      return;
    case 'fly': {
      b.v[1] += GRAVITY * dt;
      b.v[0] *= 1 - 0.08 * dt; b.v[2] *= 1 - 0.08 * dt; // a little air drag
      for (let i = 0; i < 3; i++) { b.p[i] += b.v[i] * dt; b.r[i] += b.w[i] * dt; }
      const r = Math.hypot(b.p[0], b.p[2]);
      const nx = r > 1e-4 ? b.p[0] / r : 1, nz = r > 1e-4 ? b.p[2] / r : 0;
      const radial = b.v[0] * nx + b.v[2] * nz;

      if (cupSolid && r < RIM_R + 0.06 && b.p[1] < RIM_Y + 0.05 && b.p[1] > SAUCER_TOP) {
        if (b.p[1] > RIM_Y - 0.15 && b.v[1] < 0) {
          // Clipped the rim: hop outward — beans never drop into the coffee.
          b.p[1] = RIM_Y + 0.05;
          b.v[1] = Math.abs(b.v[1]) * 0.35;
          b.v[0] += nx * 1.1; b.v[2] += nz * 1.1;
        } else {
          // Hit the side of the cup: push out and reflect.
          b.p[0] = nx * (RIM_R + 0.06); b.p[2] = nz * (RIM_R + 0.06);
          if (radial < 0) { b.v[0] -= 1.3 * radial * nx; b.v[2] -= 1.3 * radial * nz; }
        }
        b.w[0] *= 0.7; b.w[2] *= 0.7; b.bounces++;
      } else if (r < SAUCER_R && b.p[1] <= SAUCER_TOP + BEAN_REST_H && b.v[1] < 0 && b.p[1] > SAUCER_TOP - 0.05) {
        // Saucer: bounce and slide off toward the table.
        b.p[1] = SAUCER_TOP + BEAN_REST_H;
        b.v[1] = Math.abs(b.v[1]) * 0.3 + 0.25;
        b.v[0] = b.v[0] * 0.5 + nx * 0.9; b.v[2] = b.v[2] * 0.5 + nz * 0.9;
        b.w[0] *= 0.6; b.w[1] *= 0.8; b.w[2] *= 0.6; b.bounces++;
      } else if (b.p[1] <= BEAN_REST_H && b.v[1] < 0) {
        // Table: bounce with friction; settle when slow.
        b.p[1] = BEAN_REST_H;
        b.v[1] = -b.v[1] * 0.3;
        b.v[0] *= 0.55; b.v[2] *= 0.55;
        b.w[0] *= 0.5; b.w[1] *= 0.6; b.w[2] *= 0.5; b.bounces++;
        if (b.v[1] < 0.35 || b.bounces > 5) { b.state = 'rest'; b.t = 0; b.v = [0, 0, 0]; }
      }
      if (b.p[1] < -1 || b.p[0] < -4 || b.p[0] > 6) spawnBean(b, 0.5 + rnd(), rnd);
      return;
    }
    case 'rest': {
      b.t += dt;
      const k = Math.min(1, dt * 7);
      b.r[0] += wrapToward(b.r[0], b.target[0]) * k;
      b.r[2] += wrapToward(b.r[2], b.target[2]) * k;
      if (b.t > b.restFor) { b.state = 'fade'; b.t = 0; }
      return;
    }
    case 'fade':
      b.t += dt;
      b.scale = Math.max(0, 1 - b.t / 0.9);
      if (b.t > 0.9) spawnBean(b, 0.2 + rnd() * 2.2, rnd);
  }
}
