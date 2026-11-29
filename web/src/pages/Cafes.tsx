import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, MapPin, Plus, Store } from 'lucide-react';
import { LinkButton, Skeleton } from '@/components/ui';
import { Logo } from '@/components/layout/CustomerLayout';
import { BeanRain } from '@/components/BeanDrop';
import { api } from '@/lib/api';
import { useApp } from '@/state/app';

interface CafeCard { slug: string; name: string; tagline: string; location: string; openHours: string; items: number; sample: boolean }

/** Platform directory: every café on Café Companion, plus self-serve sign-up. */
export default function Cafes() {
  const [cafes, setCafes] = useState<CafeCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = useApp((s) => s.slug);
  const boot = useApp((s) => s.boot);
  const nav = useNavigate();
  useEffect(() => { api<{ cafes: CafeCard[] }>('/cafes').then((r) => setCafes(r.cafes)).catch((e) => setError(e.message)); }, []);

  const enter = async (slug: string) => { await boot({ slug }); nav('/'); };

  return (
    <div className="relative min-h-screen overflow-hidden">
      <BeanRain count={14} className="opacity-60" />
      <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-8 md:px-6">
        <header className="flex items-center justify-between"><Logo /><Link to="/admin/login" className="text-[13.5px] font-semibold text-coffee hover:text-espresso">Staff sign in</Link></header>
        <div className="mt-14 max-w-2xl">
          <div className="eyebrow">Choose your café</div>
          <h1 className="mt-2 text-[38px] leading-[1.05] md:text-[56px]">Every café, its own companion.</h1>
          <p className="mt-4 text-[16px] leading-relaxed text-coffee">Each café brings its own menu — we turn it into a guide anyone can understand, with ordering, better waits and a live sense of the room.</p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {error && <div className="rounded-3xl bg-rose/10 p-5 text-rose">{error}</div>}
          {!cafes && !error && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48" />)}
          {cafes?.map((c, i) => (
            <motion.button key={c.slug} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} whileHover={{ y: -4 }}
              onClick={() => enter(c.slug)} className="group flex flex-col rounded-[28px] bg-white/80 p-6 text-left shadow-soft transition-shadow hover:shadow-lift">
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-espresso font-display text-[20px] text-latte">{c.name[0]}</span>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {c.sample && <span className="rounded-full bg-caramel/15 px-2.5 py-1 text-[11px] font-bold text-[#8A5A33]">SAMPLE DATA</span>}
                  {current === c.slug && <span className="rounded-full bg-sage/15 px-2.5 py-1 text-[11px] font-bold text-[#56604A]">CURRENT</span>}
                </div>
              </div>
              <div className="mt-4 font-display text-[22px] leading-tight">{c.name}</div>
              <p className="mt-1 line-clamp-2 text-[13.5px] text-coffee">{c.tagline || 'A café on Café Companion.'}</p>
              <div className="mt-4 flex items-center gap-1.5 text-[12.5px] text-coffee"><MapPin className="h-3.5 w-3.5 shrink-0 text-caramel" /><span className="truncate">{c.location}</span></div>
              <div className="mt-auto flex items-center justify-between pt-5 text-[13px]">
                <span className="text-coffee">{c.items} menu items</span>
                <span className="inline-flex items-center gap-1 font-semibold text-caramel">Enter <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
              </div>
            </motion.button>
          ))}
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
            className="flex flex-col justify-between rounded-[28px] border-2 border-dashed border-latte/70 p-6">
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cream text-caramel"><Store className="h-6 w-6" /></span>
              <div className="mt-4 font-display text-[22px]">Run a café?</div>
              <p className="mt-1 text-[13.5px] text-coffee">Create your space in a minute and paste your menu — we’ll explain every item for your guests.</p>
            </div>
            <LinkButton to="/admin/signup" className="mt-5 self-start"><Plus className="h-4 w-4" />Add your café</LinkButton>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
