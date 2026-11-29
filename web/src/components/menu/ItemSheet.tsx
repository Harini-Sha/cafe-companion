import { dropBeans } from '@/components/BeanDrop';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, Clock, Flame, HelpCircle, Minus, Plus, Sparkles, Candy, ListChecks, Shuffle } from 'lucide-react';
import { Sheet, Button, Meter, Badge, Spinner } from '@/components/ui';
import { ItemArt } from './ItemArt';
import { DietDots } from './MenuCard';
import { api } from '@/lib/api';
import { cx, inr } from '@/lib/format';
import type { MenuItem } from '@/lib/types';
import { useApp } from '@/state/app';

const QUESTIONS = [
  { id: 'what', label: 'What is this?', icon: HelpCircle },
  { id: 'sweet', label: 'Is this sweet?', icon: Candy },
  { id: 'spicy', label: 'Is this spicy?', icon: Flame },
  { id: 'inside', label: "What's inside?", icon: ListChecks },
  { id: 'similar', label: 'Something similar', icon: Shuffle },
] as const;

const SWEET = ['Not sweet', 'Barely sweet', 'Lightly sweet', 'Medium', 'Sweet', 'Very sweet'];
const BITTER = ['None', 'Gentle', 'Soft', 'Noticeable', 'Bold', 'Intense'];
const SPICE = ['None', 'Very mild', 'Mild', 'Medium', 'Hot', 'Very hot'];
const CAFFEINE = { none: 'No caffeine', low: 'Low caffeine', medium: 'Medium caffeine', high: 'High caffeine' };

export function ItemSheet({ item, onClose, onSwitch }: { item: MenuItem | null; onClose: () => void; onSwitch: (id: string) => void }) {
  return (
    <Sheet open={!!item} onClose={onClose} label={item?.name ?? 'Menu item'} wide>
      {item && <ItemBody key={item.id} item={item} onClose={onClose} onSwitch={onSwitch} />}
    </Sheet>
  );
}

function ItemBody({ item, onClose, onSwitch }: { item: MenuItem; onClose: () => void; onSwitch: (id: string) => void }) {
  const { slug, token, addToCart, toast, menu } = useApp();
  const [size, setSize] = useState(item.sizes[0]?.label);
  const [opts, setOpts] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(item.customizations.map((g) => [g.id, g.type === 'single' ? [g.options[0].label] : []])),
  );
  const [removed, setRemoved] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [qty, setQty] = useState(1);
  const [answer, setAnswer] = useState<{ q: string; text?: string; similar?: { itemId: string; reason: string }[]; loading: boolean } | null>(null);

  const allOpts = item.customizations.flatMap((g) => g.options);
  const flatOpts = Object.values(opts).flat().filter((o) => !item.customizations.some((g) => g.type === 'single' && g.options[0].label === o));
  const unit = item.price + (item.sizes.find((s) => s.label === size)?.priceDelta ?? 0) + flatOpts.reduce((s, o) => s + (allOpts.find((x) => x.label === o)?.priceDelta ?? 0), 0);

  useEffect(() => { setAnswer(null); }, [item.id]);

  const ask = async (q: string) => {
    setAnswer({ q, loading: true });
    try {
      const r = await api<{ answer: string; similar?: { itemId: string; reason: string }[] }>(`/cafes/${slug}/menu/${item.id}/ask`, { body: { question: q }, token });
      setAnswer({ q, text: r.answer, similar: r.similar, loading: false });
    } catch (e) {
      setAnswer({ q, text: (e as Error).message, loading: false });
    }
  };

  const add = (e?: React.MouseEvent) => {
    dropBeans(e ? { x: e.clientX, y: e.clientY } : null, Math.min(8, 3 + qty));
    addToCart({ menuItemId: item.id, name: item.name, quantity: qty, size, options: flatOpts, removed, instructions: notes.trim() || undefined, unitPrice: unit });
    toast({ title: `${qty} × ${item.name} added`, body: 'Your order is waiting in the cart.', tone: 'success', action: { label: 'Cart', to: '/order' } });
    onClose();
  };

  const similar = useMemo(() => answer?.similar?.map((s) => ({ ...s, item: menu?.items.find((m) => m.id === s.itemId) })).filter((s) => s.item), [answer, menu]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-[1fr_1.15fr]">
      <div className="p-4 pb-0 md:sticky md:top-0 md:self-start md:p-6 md:pr-2">
        <motion.div layoutId={`art-${item.id}`} className="aspect-square w-full"><ItemArt item={item} /></motion.div>
        <div className="mt-4 hidden grid-cols-3 gap-3 md:grid">
          <Fact label="Prep" value={`${item.prepMinutes} min`} />
          <Fact label="Serve" value={item.temperature === 'room' ? 'Room temp' : item.temperature === 'cold' ? 'Cold' : 'Hot'} />
          <Fact label="Energy" value={item.calories ? `${item.calories} kcal` : '—'} />
        </div>
      </div>

      <div className="space-y-6 p-5 md:p-6 md:pl-4">
        <div>
          <DietDots item={item} />
          <h2 className="mt-3 text-[30px] leading-tight">{item.name}</h2>
          <div className="mt-1 flex items-center gap-3 text-[14px] text-coffee">
            <span className="text-[18px] font-semibold text-chocolate">{inr(item.price)}</span>
            <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" />{item.prepMinutes} min</span>
            <span>{CAFFEINE[item.caffeine]}</span>
          </div>
          <p className="mt-4 text-[15px] leading-relaxed text-chocolate">{item.description}</p>
          {item.familiarAs && <p className="mt-2 rounded-2xl bg-cream/80 px-4 py-3 text-[14px] italic text-coffee">“{item.familiarAs}”</p>}
        </div>

        {/* Ask about it */}
        <div>
          <div className="eyebrow mb-2.5">Ask about it</div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {QUESTIONS.map((q) => (
              <button key={q.id} onClick={() => ask(q.id)} className={cx('inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition', answer?.q === q.id ? 'bg-espresso text-warm' : 'bg-white text-chocolate shadow-soft hover:bg-cream')}>
                <q.icon className="h-4 w-4" />{q.label}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            {answer && (
              <motion.div key={answer.q} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 rounded-2xl bg-white/80 p-4 shadow-soft">
                {answer.loading ? <div className="flex items-center gap-2 text-[14px] text-coffee"><Spinner className="h-4 w-4" />Thinking…</div> : (
                  <>
                    <p className="flex gap-2 text-[14px] leading-relaxed text-chocolate"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />{answer.text}</p>
                    {similar && similar.length > 0 && (
                      <div className="mt-3 grid gap-2">
                        {similar.map((s) => (
                          <button key={s.itemId} onClick={() => onSwitch(s.itemId)} className="flex items-center gap-3 rounded-xl bg-cream/70 p-2 text-left transition hover:bg-cream">
                            <div className="h-12 w-12 shrink-0"><ItemArt item={s.item!} rounded="rounded-xl" /></div>
                            <div className="min-w-0"><div className="text-[14px] font-semibold">{s.item!.name}</div><div className="truncate text-[12.5px] text-coffee">{s.reason}</div></div>
                            <span className="ml-auto text-[13px] font-semibold text-chocolate">{inr(s.item!.price)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Taste profile */}
        <div className="rounded-3xl bg-cream/60 p-5">
          <div className="eyebrow mb-4">Taste profile</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Meter label="Sweetness" value={item.sweetness} words={SWEET} />
            <Meter label="Bitterness" value={item.bitterness} words={BITTER} />
            {item.spice != null && <Meter label="Spice" value={item.spice} words={SPICE} />}
            <div><div className="mb-1.5 text-[12px] font-semibold text-chocolate">Texture</div><div className="text-[13px] text-coffee">{item.texture}</div></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5">{item.tasteNotes.map((t) => <Badge key={t} tone="caramel">{t}</Badge>)}</div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="eyebrow mb-2">Ingredients</div>
            <ul className="space-y-1 text-[14px] text-chocolate">{item.ingredients.map((i) => <li key={i} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-caramel" />{i}</li>)}</ul>
          </div>
          <div>
            <div className="eyebrow mb-2">Dietary & allergens</div>
            <div className="space-y-1.5 text-[13.5px] text-chocolate">
              <Diet ok={item.vegetarian} label="Vegetarian" /><Diet ok={item.vegan} label="Vegan" /><Diet ok={item.glutenFree} label="Gluten-free" /><Diet ok={item.dairyFree} label="Dairy-free" />
            </div>
            {item.allergens.length > 0 && (
              <div className="mt-3 flex gap-2 rounded-2xl bg-rose/[0.07] p-3 text-[13px] text-rose"><AlertTriangle className="h-4 w-4 shrink-0" /><span>Contains {item.allergens.join(', ')}. Tell the barista about severe allergies.</span></div>
            )}
          </div>
        </div>

        {/* Customise */}
        {item.available && (
          <div className="space-y-5 border-t border-latte/30 pt-6">
            {item.sizes.length > 0 && (
              <Group label="Size">
                {item.sizes.map((s) => <Opt key={s.label} active={size === s.label} onClick={() => setSize(s.label)} label={s.label} delta={s.priceDelta} />)}
              </Group>
            )}
            {item.customizations.map((g) => (
              <Group key={g.id} label={g.label} hint={g.type === 'multi' ? 'Choose any' : undefined}>
                {g.options.map((o) => {
                  const active = opts[g.id]?.includes(o.label);
                  return <Opt key={o.label} active={!!active} delta={o.priceDelta} label={o.label} onClick={() => setOpts((p) => ({ ...p, [g.id]: g.type === 'single' ? [o.label] : active ? p[g.id].filter((x) => x !== o.label) : [...(p[g.id] ?? []), o.label] }))} />;
                })}
              </Group>
            ))}
            {item.removable.length > 0 && (
              <Group label="Leave out" hint="Tap to remove">
                {item.removable.map((r) => <Opt key={r} active={removed.includes(r)} label={`No ${r.toLowerCase()}`} onClick={() => setRemoved((p) => (p.includes(r) ? p.filter((x) => x !== r) : [...p, r]))} />)}
              </Group>
            )}
            <div>
              <label htmlFor="notes" className="mb-2 block text-[13px] font-semibold text-chocolate">Special instructions</label>
              <textarea id="notes" rows={2} maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Extra hot, in a ceramic cup, allergy notes…" className="field resize-none" />
            </div>
          </div>
        )}

        <div className="sticky bottom-0 -mx-5 flex items-center gap-3 bg-gradient-to-t from-warm via-warm to-warm/0 px-5 pb-5 pt-6 md:-mx-6 md:px-6">
          {item.available ? (
            <>
              <div className="flex items-center rounded-full bg-cream p-1">
                <button aria-label="Fewer" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white"><Minus className="h-4 w-4" /></button>
                <span className="w-7 text-center font-semibold" aria-live="polite">{qty}</span>
                <button aria-label="More" onClick={() => setQty((q) => Math.min(20, q + 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white"><Plus className="h-4 w-4" /></button>
              </div>
              <Button size="lg" className="flex-1" onClick={(e) => add(e)}>Add to order · {inr(unit * qty)}</Button>
            </>
          ) : <div className="w-full rounded-full bg-cream py-4 text-center text-[14px] font-semibold text-coffee">Sold out for now — try “Something similar”</div>}
        </div>
      </div>
    </div>
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-cream/70 px-3 py-2.5 text-center"><div className="text-[11px] uppercase tracking-wider text-coffee">{label}</div><div className="mt-0.5 text-[14px] font-semibold text-chocolate">{value}</div></div>
);
const Diet = ({ ok, label }: { ok: boolean; label: string }) => (
  <div className={cx('flex items-center gap-2', !ok && 'text-coffee/50')}>
    <span className={cx('grid h-4 w-4 place-items-center rounded-full', ok ? 'bg-sage text-white' : 'bg-latte/40')}>{ok ? <Check className="h-3 w-3" /> : <Minus className="h-3 w-3" />}</span>{label}
  </div>
);
const Group = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div><div className="mb-2 flex items-baseline gap-2"><span className="text-[13px] font-semibold text-chocolate">{label}</span>{hint && <span className="text-[12px] text-coffee/70">{hint}</span>}</div><div className="flex flex-wrap gap-2">{children}</div></div>
);
const Opt = ({ active, onClick, label, delta }: { active: boolean; onClick: () => void; label: string; delta?: number }) => (
  <motion.button whileTap={{ scale: 0.95 }} onClick={onClick} aria-pressed={active}
    className={cx('rounded-2xl px-3.5 py-2.5 text-[13px] font-medium transition-colors', active ? 'bg-espresso text-warm' : 'bg-white text-chocolate shadow-[inset_0_0_0_1px_rgba(121,84,61,0.15)] hover:bg-cream')}>
    {label}{delta ? <span className={cx('ml-1.5', active ? 'text-latte' : 'text-coffee/70')}>+{inr(delta)}</span> : null}
  </motion.button>
);
