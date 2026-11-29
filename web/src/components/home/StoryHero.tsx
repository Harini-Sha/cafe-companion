import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { ArrowRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CssCup } from '@/components/three/Hero3D';
import { useApp } from '@/state/app';
import { cx } from '@/lib/format';

const BrewScene = lazy(() => import('@/components/three/BrewScene'));

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const canWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

/**
 * Pinned, scroll-driven hero: one oversized word per scene, a 3D object that
 * transforms between scenes, and a short story beat with a single action.
 */
export function StoryHero() {
  const { info, status, session } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [scene, setScene] = useState(0);
  // 'anim' = live scene, 'still' = one composed frame (phones, reduced motion), 'none' = no WebGL.
  const [mode, setMode] = useState<'pending' | 'anim' | 'still' | 'none'>('pending');
  useMotionValueEvent(scrollYProgress, 'change', (p) => setScene(p < 0.33 ? 0 : p < 0.7 ? 1 : 2));
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.matchMedia('(max-width: 767px)').matches;
    const go = () => setMode(!canWebGL() ? 'none' : reduce || small ? 'still' : 'anim');
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    // Load when idle, but never later than 1.5s (idle callbacks can starve on busy or background tabs).
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 150);
  }, []);

  const name = info?.cafe.name.replace(/\s*\(.*\)$/, '') ?? 'your café';
  const scenes = [
    { word: 'Brew', kicker: `Welcome to ${name}`, title: 'Know it before you order it', body: `Every drink and dish explained in plain words — taste, texture, sweetness and what’s inside.`, cta: { to: '/menu', label: 'Explore the menu' } },
    { word: 'Pour', kicker: status ? `About ${status.waitMinutes} min right now` : 'Order from your table', title: 'Order without the queue', body: `Tap to order${session?.tableLabel ? ` to table ${session.tableLabel}` : ''} and watch it brew, live.`, cta: { to: '/menu', label: 'Start an order' } },
    { word: 'Stay', kicker: status ? `${status.guestsDiscovering} people open to meeting` : 'Make the wait worth it', title: 'Make the wait worth it', body: 'Find people who share your interests, play a quick coffee quiz, and tell us how the room feels.', cta: { to: '/connect', label: 'Meet people here' } },
  ];
  const s = scenes[scene];
  const jump = (i: number) => {
    const el = ref.current; if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (el.offsetHeight - window.innerHeight) * [0.05, 0.52, 0.95][i], behavior: 'smooth' });
  };

  return (
    <section ref={ref} className="relative ml-[calc(50%-50vw)] h-[300vh] w-screen" aria-label="Welcome">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Oversized word */}
        <div className="pointer-events-none absolute inset-x-0 top-[13%] flex justify-center [--hero-word:clamp(110px,25vw,360px)] md:right-auto md:top-[17%] md:justify-start md:pl-10 md:[--hero-word:clamp(96px,12vw,220px)]" aria-hidden>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={s.word} className="flex select-none font-display font-black leading-[0.8] tracking-[-0.06em] text-espresso" style={{ fontSize: 'var(--hero-word)', fontVariationSettings: '"SOFT" 30, "WONK" 0' }}>
              {s.word.split('').map((ch, i) => (
                <span key={i} className="-mx-[0.1em] inline-block overflow-hidden px-[0.1em] pb-[0.06em]">
                  <motion.span className="inline-block" initial={{ y: '105%' }} animate={{ y: '0%' }} exit={{ y: '-105%' }} transition={{ duration: 0.7, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}>{ch}</motion.span>
                </span>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* 3D coffee-making scene — right side on desktop, between word and copy on phones */}
        <div className="absolute inset-x-0 top-[22%] z-10 h-[36%] md:inset-y-0 md:left-[42%] md:right-0 md:top-0 md:h-full">
          {mode === 'pending' ? null : mode !== 'none' ? (
            <Boundary fallback={<div className="grid h-full place-items-center"><div className="w-64"><CssCup /></div></div>}>
              <Suspense fallback={<div className="grid h-full place-items-center"><div className="w-64 md:translate-x-[18%]"><CssCup /></div></div>}>
                <motion.div className="h-full w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1 }}>
                  <BrewScene still={mode === 'still'} />
                </motion.div>
              </Suspense>
            </Boundary>
          ) : <div className="grid h-full place-items-center pt-24"><div className="w-64"><CssCup /></div></div>}
        </div>

        {/* Story beat */}
        <div className="absolute inset-x-0 bottom-0 z-20 px-5 pb-[calc(96px+env(safe-area-inset-bottom))] md:px-10 md:pb-14">
          <AnimatePresence mode="wait">
            <motion.div key={scene} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.45 }} className="max-w-sm rounded-3xl bg-warm/70 p-1 backdrop-blur-[2px] md:bg-transparent md:p-0 md:backdrop-blur-0">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-caramel">
                {scene === 0 && <MapPin className="h-3.5 w-3.5" />}{scene === 0 && info ? info.cafe.location.split(',').slice(-2).join(',').trim() : s.kicker}
              </div>
              <h2 className="mt-2 text-[26px] font-extrabold leading-[1.05] md:text-[32px]">{scene === 0 ? s.title : s.title}</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-coffee">{scene === 0 ? `${s.kicker}. ${s.body}` : s.body}</p>
              <Link to={s.cta.to} className="group mt-4 inline-flex items-center gap-2 rounded-full bg-espresso px-5 py-3 text-[14px] font-semibold text-warm shadow-lift transition hover:bg-chocolate">
                {s.cta.label}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Scene dots */}
        <nav className="absolute right-4 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-2 md:right-8" aria-label="Story scenes">
          <span className="mb-1 font-display text-[12px] font-bold text-espresso">0{scene + 1}</span>
          {scenes.map((x, i) => (
            <button key={x.word} onClick={() => jump(i)} aria-label={`Go to ${x.word}`} aria-current={i === scene}
              className={cx('w-1.5 rounded-full transition-all duration-500', i === scene ? 'h-7 bg-espresso' : 'h-1.5 bg-latte hover:bg-caramel')} />
          ))}
          <span className="mt-1 font-display text-[12px] text-coffee">03</span>
        </nav>

        {/* Scroll cue */}
        <motion.div className="absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-coffee md:flex"
          animate={{ opacity: scene === 2 ? 0 : 1 }}>
          <span className="flex h-8 w-5 justify-center rounded-full border-[1.5px] border-coffee/60 pt-1.5"><motion.span className="h-1.5 w-1 rounded-full bg-coffee" animate={{ y: [0, 8, 0], opacity: [1, 0.2, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} /></span>
          Scroll
        </motion.div>
      </div>
    </section>
  );
}
