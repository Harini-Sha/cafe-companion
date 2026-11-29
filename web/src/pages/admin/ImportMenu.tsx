import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, FileUp, Sparkles, Wand2, AlertTriangle } from 'lucide-react';
import { Button, Sheet, Toggle, Badge } from '@/components/ui';
import { ItemArt } from '@/components/menu/ItemArt';
import { BeanSvg } from '@/components/BeanDrop';
import { cx, inr } from '@/lib/format';
import type { MenuItem } from '@/lib/types';
import { useApp } from '@/state/app';
import { adminApi } from './AdminApp';

type Draft = Omit<MenuItem, 'id' | 'categoryId'> & { category: string; confidence: 'high' | 'medium' | 'low'; source: string; include?: boolean };

const EXAMPLE = `Hot Coffee
Cappuccino ₹249
Hot Hazelnut Latte ₹349
Pour Over - single origin, brewed on a V60 ₹299

Cold Coffee
Classic Cold Brew ₹315
Iced French Vanilla Latte ₹370

Bakes
Butter Croissant ₹199
Walnut Brownie ₹199`;

/**
 * Paste → preview → save. Works with free text, CSV (name,price,category,description)
 * or JSON. Every item is explained for guests; owners review guesses before saving.
 */
export function ImportMenu({ open, onClose, onDone, hasItems }: { open: boolean; onClose: () => void; onDone: () => void; hasItems: boolean }) {
  const toast = useApp((s) => s.toast);
  const [text, setText] = useState('');
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState<'preview' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const preview = async () => {
    setBusy('preview'); setError(null);
    try {
      const r = await adminApi<{ items: Draft[] }>('/menu/import/preview', { body: { text } });
      setDrafts(r.items.map((d) => ({ ...d, include: true })));
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  };

  const save = async () => {
    const items = drafts!.filter((d) => d.include).map(({ include: _i, confidence: _c, source: _s, ...d }) => d);
    setBusy('save'); setError(null);
    try {
      const r = await adminApi<{ created: number }>('/menu/import', { body: { items, replace } });
      toast({ title: `${r.created} items added to your menu`, body: 'Guests can see them right away.', tone: 'success' });
      setDrafts(null); setText(''); onDone();
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  };

  const update = (i: number, patch: Partial<Draft>) => setDrafts((d) => d && d.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const included = drafts?.filter((d) => d.include).length ?? 0;
  const review = drafts?.filter((d) => d.include && d.confidence === 'low').length ?? 0;

  return (
    <Sheet open={open} onClose={onClose} label="Import menu" wide>
      <div className="p-5 md:p-7">
        <AnimatePresence mode="wait">
          {busy === 'preview' ? (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center py-20 text-center">
              <div className="relative h-24 w-24">
                {[0, 1, 2, 3].map((i) => (
                  <motion.div key={i} className="absolute left-1/2 top-0 w-5" initial={{ y: -10, opacity: 0 }}
                    animate={{ y: [-10, 56], opacity: [0, 1, 0], rotate: [0, 160] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.27, ease: 'easeIn' }}
                    style={{ marginLeft: (i % 2 ? 8 : -14) }}><BeanSvg shade={i} /></motion.div>
                ))}
                <div className="absolute bottom-0 left-1/2 h-8 w-16 -translate-x-1/2 rounded-b-[40%] bg-cream shadow-inset"><div className="mx-auto mt-0.5 h-2 w-14 rounded-full bg-coffee" /></div>
              </div>
              <div className="mt-6 font-display text-[22px]">Brewing your menu…</div>
              <p className="mt-1 text-[14px] text-coffee">Explaining each item, guessing ingredients and allergens.</p>
            </motion.div>
          ) : !drafts ? (
            <motion.div key="paste" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="eyebrow">Import menu</div>
              <h2 className="mt-1 text-[26px]">Paste your menu — we’ll do the explaining</h2>
              <p className="mt-1 max-w-xl text-[14px] text-coffee">One item per line with its price. Headings on their own line become categories. You can also upload a CSV (<code>name,price,category,description</code>) or JSON. Nothing is saved until you review it.</p>
              <textarea rows={11} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} className="field mt-5 resize-y font-mono text-[13px] leading-relaxed" aria-label="Menu text" />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button variant="soft" size="sm" onClick={() => file.current?.click()}><FileUp className="h-4 w-4" />Upload file</Button>
                <input ref={file} type="file" accept=".txt,.csv,.json,text/plain,text/csv,application/json" className="sr-only"
                  onChange={async (e) => { const f = e.target.files?.[0]; if (f) { if (f.size > 60_000) setError('That file is larger than 60 KB.'); else setText(await f.text()); } e.target.value = ''; }} />
                <Button variant="ghost" size="sm" onClick={() => setText(EXAMPLE)}><Wand2 className="h-4 w-4" />Try an example</Button>
                <span className="text-[12px] text-coffee/80">{text.trim() ? `${text.trim().split(/\n/).length} lines` : ''}</span>
              </div>
              {error && <div role="alert" className="mt-4 rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{error}</div>}
              <div className="mt-6 flex gap-2"><Button size="lg" disabled={!text.trim()} onClick={preview}><Sparkles className="h-4 w-4" />Explain my menu</Button><Button size="lg" variant="ghost" onClick={onClose}>Cancel</Button></div>
            </motion.div>
          ) : (
            <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <button onClick={() => setDrafts(null)} className="mb-2 inline-flex items-center gap-1 text-[13px] font-semibold text-coffee hover:text-espresso"><ArrowLeft className="h-4 w-4" />Edit text</button>
              <h2 className="text-[26px]">Review {drafts.length} items</h2>
              <p className="mt-1 text-[14px] text-coffee">
                {drafts[0]?.source === 'gemini' ? 'Explained by Gemini.' : 'Explained by the built-in coffee knowledge base (add a Gemini key for richer descriptions).'} Check prices and allergens — you can fine-tune any item later.
              </p>
              {review > 0 && <div className="mt-3 flex items-center gap-2 rounded-2xl bg-caramel/10 px-4 py-2.5 text-[13px] text-[#8A5A33]"><AlertTriangle className="h-4 w-4" />{review} item{review > 1 ? 's' : ''} we didn’t recognise — please add a description after importing.</div>}
              <ul className="mt-4 max-h-[48vh] divide-y divide-cream overflow-y-auto rounded-2xl bg-white/80 shadow-soft">
                {drafts.map((d, i) => (
                  <li key={i} className={cx('px-3 py-2.5', !d.include && 'opacity-45')}>
                    <div className="flex items-center gap-3">
                      <input type="checkbox" checked={!!d.include} onChange={(e) => update(i, { include: e.target.checked })} aria-label={`Include ${d.name}`} className="h-4 w-4 accent-[#79543D]" />
                      <div className="h-11 w-11 shrink-0"><ItemArt item={{ ...d, name: d.name }} rounded="rounded-xl" /></div>
                      <div className="min-w-0 flex-1">
                        <input className="w-full bg-transparent text-[14px] font-semibold outline-none focus:underline" value={d.name} onChange={(e) => update(i, { name: e.target.value })} aria-label="Name" />
                        <div className="flex items-center gap-1.5 text-[12px] text-coffee">
                          <input className="w-28 bg-transparent outline-none focus:underline" value={d.category} onChange={(e) => update(i, { category: e.target.value })} aria-label="Category" />
                          <span>·</span><span>{d.vegan ? 'Vegan' : d.vegetarian ? 'Veg' : 'Non-veg'}</span>
                          {d.allergens.length > 0 && <span className="truncate">· {d.allergens.join(', ')}</span>}
                        </div>
                      </div>
                      <Badge tone={d.confidence === 'high' ? 'sage' : d.confidence === 'medium' ? 'cream' : 'caramel'} className="hidden sm:inline-flex">{d.confidence === 'low' ? 'Review' : d.confidence}</Badge>
                      <label className="flex w-20 items-center rounded-lg bg-cream/60 px-2"><span className="text-[12px] text-coffee">₹</span>
                        <input inputMode="numeric" className="w-full bg-transparent px-1 py-1 text-right text-[13.5px] font-semibold outline-none" value={d.price} onChange={(e) => update(i, { price: Number(e.target.value.replace(/\D/g, '')) || 0 })} aria-label="Price" /></label>
                      <button onClick={() => setExpanded(expanded === i ? null : i)} className="text-[12px] font-semibold text-caramel">{expanded === i ? 'Less' : 'More'}</button>
                    </div>
                    {expanded === i && (
                      <div className="ml-[76px] mt-2 space-y-1 text-[12.5px] text-chocolate">
                        <textarea rows={2} className="field resize-none py-2 text-[12.5px]" value={d.description} onChange={(e) => update(i, { description: e.target.value, tagline: e.target.value.split(/(?<=[.!?])\s/)[0] })} aria-label="Description" />
                        <div className="text-coffee">Ingredients: {d.ingredients.join(', ')} · Sweetness {d.sweetness}/5 · {d.temperature} · ~{d.prepMinutes} min</div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {hasItems && <label className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-cream/60 px-4 py-3 text-[13.5px]"><span><b>Replace my current menu</b><span className="block text-[12px] text-coffee">Off: new items are added alongside existing ones.</span></span><Toggle checked={replace} onChange={setReplace} label="Replace current menu" /></label>}
              {error && <div role="alert" className="mt-4 rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{error}</div>}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Button size="lg" disabled={!included} loading={busy === 'save'} onClick={save}>Add {included} item{included === 1 ? '' : 's'} to menu</Button>
                <span className="text-[12.5px] text-coffee">{inr(drafts.filter((d) => d.include).reduce((s, d) => s + d.price, 0) / Math.max(1, included))} average price</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  );
}
