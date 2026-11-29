import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, SlidersHorizontal, Coffee, X } from 'lucide-react';
import { Chip, EmptyState, Skeleton, Button } from '@/components/ui';
import { MenuCard } from '@/components/menu/MenuCard';
import { ItemSheet } from '@/components/menu/ItemSheet';
import { AssistantLauncher, MenuAssistant } from '@/components/menu/MenuAssistant';
import { useApp } from '@/state/app';
import type { MenuItem } from '@/lib/types';
import { cx } from '@/lib/format';

const FILTERS: { id: string; label: string; test: (m: MenuItem) => boolean }[] = [
  { id: 'veg', label: 'Vegetarian', test: (m) => m.vegetarian },
  { id: 'vegan', label: 'Vegan', test: (m) => m.vegan },
  { id: 'df', label: 'Dairy-free', test: (m) => m.dairyFree },
  { id: 'gf', label: 'Gluten-free', test: (m) => m.glutenFree },
  { id: 'cold', label: 'Cold', test: (m) => m.temperature === 'cold' },
  { id: 'hot', label: 'Hot', test: (m) => m.temperature === 'hot' },
  { id: 'notsweet', label: 'Not sweet', test: (m) => m.sweetness <= 1 },
  { id: 'nocaf', label: 'No caffeine', test: (m) => m.caffeine === 'none' },
  { id: 'quick', label: 'Under 5 min', test: (m) => m.prepMinutes <= 4 },
  { id: 'spicy', label: 'A little spicy', test: (m) => (m.spice ?? 0) >= 1 },
];

export default function Menu() {
  const menu = useApp((s) => s.menu);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const [filters, setFilters] = useState<string[]>([]);
  const openId = params.get('item');
  const askOpen = params.get('ask') != null;
  const current = menu?.items.find((m) => m.id === openId) ?? null;

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v == null) next.delete(k); else next.set(k, v);
    if (k === 'item' && v) next.delete('ask');
    setParams(next, { replace: k === 'item' && !!openId });
  };

  const items = useMemo(() => {
    if (!menu) return [];
    const term = q.trim().toLowerCase();
    return menu.items
      .filter((m) => cat === 'all' || m.categoryId === cat)
      .filter((m) => filters.every((f) => FILTERS.find((x) => x.id === f)!.test(m)))
      .filter((m) => !term || [m.name, m.tagline, m.description, ...m.ingredients, ...m.tasteNotes].join(' ').toLowerCase().includes(term))
      .sort((a, b) => Number(b.available) - Number(a.available));
  }, [menu, q, cat, filters]);

  const grouped = useMemo(() => {
    if (!menu || cat !== 'all' || q || filters.length) return null;
    return menu.categories.map((c) => ({ c, items: items.filter((i) => i.categoryId === c.id) })).filter((g) => g.items.length);
  }, [menu, cat, q, filters, items]);

  return (
    <div className="pt-6 md:pt-10">
      <div className="max-w-2xl">
        <div className="eyebrow">Smart menu</div>
        <h1 className="mt-1 font-black leading-[0.82] tracking-[-0.06em]" style={{ fontSize: "clamp(76px, 14vw, 190px)" }}>Taste<span className="text-caramel">.</span></h1>
        <p className="mt-4 font-display text-[22px] font-extrabold leading-tight tracking-tight md:text-[28px]">Understand it before you order it.</p>
        <p className="mt-3 text-[15px] leading-relaxed text-coffee">Every item explained in plain words — taste, texture, what's inside. Tap anything, or just tell us what you feel like.</p>
      </div>

      <div className="sticky top-16 z-20 -mx-4 mt-6 bg-warm/85 px-4 pb-3 pt-3 backdrop-blur-md md:-mx-6 md:px-6">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-coffee/60" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search drinks, dishes or ingredients" className="field rounded-full pl-11" aria-label="Search the menu" />
            {q && <button onClick={() => setQ('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-coffee hover:bg-cream"><X className="h-4 w-4" /></button>}
          </div>
          <Button variant="secondary" className="shrink-0" onClick={() => setParam('ask', '1')}>✨<span className="hidden sm:inline">Ask</span></Button>
        </div>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>
          {menu?.categories.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}
        </div>
        <div className="no-scrollbar -mx-4 mt-2 flex items-center gap-2 overflow-x-auto px-4">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-coffee/60" />
          {FILTERS.map((f) => (
            <button key={f.id} onClick={() => setFilters((p) => (p.includes(f.id) ? p.filter((x) => x !== f.id) : [...p, f.id]))} aria-pressed={filters.includes(f.id)}
              className={cx('shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition', filters.includes(f.id) ? 'bg-caramel text-white' : 'text-coffee hover:bg-cream')}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {!menu ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={<Coffee className="h-8 w-8" />} title="Nothing matches — yet" body="Try fewer filters, or describe what you'd like to the menu guide."
            action={<div className="flex gap-2"><Button variant="soft" onClick={() => { setFilters([]); setQ(''); setCat('all'); }}>Clear filters</Button><Button onClick={() => setParam('ask', '1')}>Ask the menu</Button></div>} />
        ) : grouped ? (
          <div className="space-y-12">
            {grouped.map(({ c, items: list }) => (
              <section key={c.id} aria-labelledby={`cat-${c.id}`}>
                <div className="mb-4"><h2 id={`cat-${c.id}`} className="text-[24px]">{c.name}</h2><p className="text-[13.5px] text-coffee">{c.blurb}</p></div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
                  {list.map((m, i) => <MenuCard key={m.id} item={m} index={i} onOpen={() => setParam('item', m.id)} trending={menu.trending.indexOf(m.id) >= 0 && menu.trending.indexOf(m.id) < 3 ? menu.trending.indexOf(m.id) : undefined} />)}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <motion.div layout className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {items.map((m, i) => <MenuCard key={m.id} item={m} index={i} onOpen={() => setParam('item', m.id)} />)}
          </motion.div>
        )}
      </div>

      {!current && !askOpen && <AssistantLauncher onClick={() => setParam('ask', '1')} />}
      <ItemSheet item={current} onClose={() => setParam('item', null)} onSwitch={(id) => setParam('item', id)} />
      <MenuAssistant open={askOpen} initial={params.get('ask') && params.get('ask') !== '1' ? params.get('ask')! : undefined} onClose={() => setParam('ask', null)} onOpenItem={(id) => setParam('item', id)} />
    </div>
  );
}
