import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { cx } from '@/lib/format';

/** A single roasted bean, drawn crisp at any size. */
export function BeanSvg({ className, shade = 0 }: { className?: string; shade?: number }) {
  const body = ['#4A2C1F', '#5A3424', '#3B241B'][shade % 3];
  return (
    <svg viewBox="0 0 24 32" className={className} aria-hidden>
      <defs>
        <radialGradient id={`bean-${shade}`} cx="35%" cy="30%" r="80%"><stop offset="0%" stopColor="#8A5A3C" /><stop offset="55%" stopColor={body} /><stop offset="100%" stopColor="#21130D" /></radialGradient>
      </defs>
      <ellipse cx="12" cy="16" rx="10.5" ry="14.5" fill={`url(#bean-${shade})`} />
      <path d="M10 3.5c5 5 -2 12 3 18.5 1.6 2 1.4 4.6 -0.5 6.5" stroke="#1A0F0A" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <ellipse cx="8" cy="9" rx="2.2" ry="4" fill="#fff" opacity=".12" />
    </svg>
  );
}

/** Soft background of beans drifting down — pure CSS-transform motion, no WebGL. */
export function BeanRain({ count = 12, className }: { count?: number; className?: string }) {
  const beans = useMemo(() => Array.from({ length: count }, (_, i) => ({
    left: (i * 97) % 100, size: 14 + ((i * 37) % 18), delay: (i * 1.7) % 9, dur: 9 + ((i * 53) % 7), sway: ((i * 29) % 60) - 30, rot: (i * 71) % 360, shade: i % 3,
  })), [count]);
  return (
    <div className={cx('pointer-events-none absolute inset-0 overflow-hidden', className)} aria-hidden>
      {beans.map((b, i) => (
        <motion.div key={i} className="absolute top-0" style={{ left: `${b.left}%`, width: b.size }}
          initial={{ y: -60, x: 0, rotate: b.rot, opacity: 0 }}
          animate={{ y: ['-6vh', '108vh'], x: [0, b.sway, -b.sway / 2], rotate: [b.rot, b.rot + 300], opacity: [0, 0.55, 0.55, 0] }}
          transition={{ duration: b.dur, delay: b.delay, repeat: Infinity, ease: 'linear', times: [0, 0.1, 0.9, 1] }}>
          <BeanSvg shade={b.shade} className="w-full" />
        </motion.div>
      ))}
    </div>
  );
}

// ── Add-to-cart: beans arc from the button into the cart ─────────────────────

interface Drop { id: number; x: number; y: number; tx: number; ty: number }
const useDrops = create<{ drops: Drop[]; bump: number; add: (d: Drop[]) => void; done: (id: number) => void }>((set) => ({
  drops: [], bump: 0,
  add: (d) => set((s) => ({ drops: [...s.drops, ...d] })),
  done: (id) => set((s) => ({ drops: s.drops.filter((d) => d.id !== id), bump: s.bump + (s.drops.length === 1 ? 1 : 0) })),
}));
let seq = 0;

/** Visible cart target (header link on desktop, tab bar on mobile). */
function cartTarget() {
  const els = [...document.querySelectorAll<HTMLElement>('[data-cart-target]')];
  const el = els.find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  if (!el) return { x: window.innerWidth - 40, y: 30 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export function dropBeans(from?: { x: number; y: number } | Element | null, n = 5) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { useDrops.setState((s) => ({ bump: s.bump + 1 })); return; }
  let x = window.innerWidth / 2, y = window.innerHeight * 0.75;
  if (from instanceof Element) { const r = from.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
  else if (from) ({ x, y } = from);
  const t = cartTarget();
  useDrops.getState().add(Array.from({ length: n }, (_, i) => ({ id: ++seq, x: x + (i - n / 2) * 10, y, tx: t.x, ty: t.y })));
}

/** Cart badge wiggle when beans land. */
export const useCartBump = () => useDrops((s) => s.bump);

export function BeanDropLayer() {
  const { drops, done } = useDrops();
  return (
    <div className="pointer-events-none fixed inset-0 z-[70]" aria-hidden>
      <AnimatePresence>
        {drops.map((d, i) => {
          const peak = Math.min(d.y, d.ty) - 120 - (i % 3) * 30;
          const midX = (d.x + d.tx) / 2 + ((i % 2 ? 1 : -1) * 40);
          return (
            <motion.div key={d.id} className="absolute left-0 top-0 h-5 w-4"
              initial={{ x: d.x, y: d.y, rotate: 0, scale: 0.4, opacity: 0 }}
              animate={{ x: [d.x, midX, d.tx], y: [d.y, peak, d.ty], rotate: [0, 200, 420], scale: [0.4, 1.1, 0.5], opacity: [0, 1, 0.9] }}
              transition={{ duration: 0.75 + (i % 4) * 0.06, delay: (i % 6) * 0.05, ease: [0.35, 0, 0.6, 1], times: [0, 0.45, 1] }}
              onAnimationComplete={() => done(d.id)}>
              <BeanSvg shade={i} className="-translate-x-1/2 -translate-y-1/2" />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/** Wraps the cart icon so it gives a small "catch" when beans land. */
export function CartCatch({ children }: { children: React.ReactNode }) {
  const bump = useCartBump();
  const [k, setK] = useState(0);
  useEffect(() => { if (bump) setK((x) => x + 1); }, [bump]);
  return <motion.span key={k} className="relative inline-flex" animate={k ? { scale: [1, 1.35, 0.92, 1], rotate: [0, -12, 8, 0] } : {}} transition={{ duration: 0.45 }}>{children}</motion.span>;
}
