import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { BeanRain } from '@/components/BeanDrop';

const HeroScene = lazy(() => import('./HeroScene'));

const hasWebGL = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Lightweight CSS cup used while three.js loads, or when WebGL / motion is unavailable. */
export function CssCup() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[360px] overflow-hidden">
      <BeanRain count={7} className="opacity-70" />
      <div className="absolute inset-[12%] rounded-full bg-latte/30 blur-3xl" />
      {[0, 1, 2].map((i) => (
        <span key={i} className="absolute top-[14%] h-14 w-2 rounded-full bg-gradient-to-t from-latte/0 via-latte/60 to-latte/0 animate-steam" style={{ left: `${44 + i * 6}%`, animationDelay: `${i * 0.8}s` }} />
      ))}
      <div className="absolute bottom-[18%] left-1/2 h-[9%] w-[78%] -translate-x-1/2 rounded-[50%] bg-white shadow-lift" />
      <div className="absolute bottom-[22%] left-1/2 h-[38%] w-[52%] -translate-x-1/2 rounded-b-[45%] rounded-t-[12%] bg-gradient-to-r from-white via-cream to-latte/70 shadow-lift" />
      <div className="absolute bottom-[56%] left-1/2 h-[9%] w-[52%] -translate-x-1/2 rounded-[50%] bg-coffee"><div className="absolute inset-x-[30%] inset-y-[20%] rounded-[50%] bg-latte" /></div>
      <div className="absolute bottom-[32%] right-[14%] h-[18%] w-[12%] rounded-r-full border-[10px] border-l-0 border-cream" />
      {[[12, 20], [80, 18], [18, 68], [84, 60]].map(([x, y], i) => (
        <span key={i} className="absolute h-6 w-4 rounded-[50%] bg-chocolate animate-floaty" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.7}s`, transform: `rotate(${i * 40}deg)` }} />
      ))}
    </div>
  );
}

export default function Hero3D() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Defer the 3D bundle until the browser is idle so first paint stays fast.
    const start = () => setOk(!reduce && hasWebGL());
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(start); else setTimeout(start, 200);
  }, []);
  return (
    <div className="relative aspect-square w-full max-w-[460px]">
      {ok ? (
        <Boundary fallback={<CssCup />}>
          <Suspense fallback={<CssCup />}>
            <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0">
              <HeroScene />
            </motion.div>
          </Suspense>
        </Boundary>
      ) : <CssCup />}
      {ok && (
        <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.5 }}
          className="pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/70 px-3 py-1 text-[11.5px] font-medium text-coffee backdrop-blur">
          Tap the cup to pour ☕
        </motion.span>
      )}
    </div>
  );
}
