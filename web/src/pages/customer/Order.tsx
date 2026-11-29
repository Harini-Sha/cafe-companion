import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, Clock, Store, Armchair, History as HistoryIcon, QrCode } from 'lucide-react';
import { Button, EmptyState, LinkButton, Segmented } from '@/components/ui';
import { ItemArt } from '@/components/menu/ItemArt';
import { useApp } from '@/state/app';
import { api, ApiError } from '@/lib/api';
import { cx, inr } from '@/lib/format';
import type { Order as OrderT, OrderMode } from '@/lib/types';

const PAY = [
  { id: 'pay_at_counter', label: 'Pay at counter', hint: 'Cash, card or UPI when you collect' },
  { id: 'upi_demo', label: 'UPI (demo)', hint: 'Simulated — no money moves' },
  { id: 'card_demo', label: 'Card (demo)', hint: 'Simulated — no card details needed' },
] as const;

export default function Order() {
  const { cart, setQty, clearCart, menu, info, session, slug, token, upsertOrder, toast, status, orders } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState<OrderMode>(session?.mode ?? 'dine_in');
  const [table, setTable] = useState(session?.tableLabel ?? '');
  const [notes, setNotes] = useState('');
  const [pay, setPay] = useState<(typeof PAY)[number]['id']>('pay_at_counter');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const tax = Math.round(subtotal * 0.05);
  const maxPrep = Math.max(0, ...cart.map((l) => menu?.items.find((m) => m.id === l.menuItemId)?.prepMinutes ?? 0));
  const past = orders.filter((o) => o.status === 'completed' || o.status === 'ready').slice(0, 3);

  const place = async () => {
    if (mode === 'dine_in' && !table) { setError('Choose your table so we can bring your order over.'); return; }
    setBusy(true); setError(null);
    try {
      const r = await api<{ order: OrderT }>(`/cafes/${slug}/orders`, {
        token,
        body: { mode, tableLabel: mode === 'dine_in' ? table : undefined, notes: notes.trim() || undefined, paymentMethod: pay, items: cart.map(({ menuItemId, quantity, size, options, removed, instructions }) => ({ menuItemId, quantity, size, options, removed, instructions })) },
      });
      upsertOrder(r.order);
      clearCart();
      toast({ title: `Order ${r.order.code} placed`, body: 'We’ll let you know the moment it’s ready.', tone: 'success' });
      nav(`/orders/${r.order.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not place your order. Please try again.');
    } finally { setBusy(false); }
  };

  const reorder = (o: OrderT) => {
    for (const it of o.items) {
      const m = menu?.items.find((x) => x.id === it.menuItemId);
      if (!m?.available) continue;
      useApp.getState().addToCart({ menuItemId: it.menuItemId, name: it.name, quantity: it.quantity, size: it.size, options: it.options, removed: it.removed, instructions: it.instructions, unitPrice: it.unitPrice });
    }
    toast({ title: 'Added your favourites back', tone: 'success' });
  };

  if (cart.length === 0) {
    return (
      <div className="pt-8">
        <EmptyState icon={<ShoppingBag className="h-8 w-8" />} title="Your order is empty" body="Browse the smart menu — every item is explained so you know exactly what you're getting."
          action={<div className="flex flex-wrap justify-center gap-2"><LinkButton to="/menu">Explore the menu</LinkButton>{orders.length > 0 && <LinkButton to="/orders" variant="soft"><HistoryIcon className="h-4 w-4" />Order history</LinkButton>}</div>} />
        {past.length > 0 && (
          <div className="mx-auto max-w-md">
            <div className="eyebrow mb-3">Order again</div>
            {past.map((o) => (
              <div key={o.id} className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-white/70 p-4 shadow-soft">
                <div className="min-w-0"><div className="truncate text-[14px] font-semibold">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</div><div className="text-[12px] text-coffee">{inr(o.total)}</div></div>
                <Button size="sm" variant="soft" onClick={() => reorder(o)}>Reorder</Button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 pt-6 md:grid-cols-[1.3fr_1fr] md:pt-10">
      <div>
        <div className="eyebrow">Smart ordering</div>
        <h1 className="mt-2 text-[34px] leading-tight md:text-[42px]">Your order</h1>
        <p className="mt-2 text-[14px] text-coffee">Skip the queue — we start preparing as soon as you place it.</p>
        <ul className="mt-6 space-y-3">
          <AnimatePresence initial={false}>
            {cart.map((l) => {
              const m = menu?.items.find((x) => x.id === l.menuItemId);
              return (
                <motion.li key={l.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -30, height: 0, marginBottom: 0 }}
                  className="flex gap-4 rounded-3xl bg-white/75 p-3 shadow-soft">
                  <div className="h-20 w-20 shrink-0">{m && <ItemArt item={m} rounded="rounded-2xl" />}</div>
                  <div className="min-w-0 flex-1 py-1">
                    <div className="flex justify-between gap-2"><span className="font-display text-[17px]">{l.name}</span><span className="font-semibold text-chocolate">{inr(l.unitPrice * l.quantity)}</span></div>
                    <div className="mt-0.5 text-[12.5px] leading-snug text-coffee">
                      {[l.size, ...l.options, ...l.removed.map((r) => `no ${r.toLowerCase()}`)].filter(Boolean).join(' · ') || 'As the barista makes it'}
                      {l.instructions && <div className="italic">“{l.instructions}”</div>}
                    </div>
                    {m && !m.available && <div className="mt-1 text-[12px] font-semibold text-rose">Just sold out — please remove</div>}
                    <div className="mt-2 flex items-center gap-1">
                      <button aria-label="Decrease" onClick={() => setQty(l.key, l.quantity - 1)} className="grid h-8 w-8 place-items-center rounded-full bg-cream hover:bg-latte/50">{l.quantity === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}</button>
                      <span className="w-7 text-center text-[14px] font-semibold">{l.quantity}</span>
                      <button aria-label="Increase" onClick={() => setQty(l.key, l.quantity + 1)} className="grid h-8 w-8 place-items-center rounded-full bg-cream hover:bg-latte/50"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        <Link to="/menu" className="mt-4 inline-block text-[14px] font-semibold text-caramel">+ Add something else</Link>
      </div>

      <div className="md:sticky md:top-24 md:self-start">
        <div className="space-y-5 rounded-[28px] bg-white/80 p-5 shadow-soft md:p-6">
          <Segmented value={mode} onChange={setMode} options={[{ value: 'dine_in', label: <span className="inline-flex items-center gap-1.5"><Armchair className="h-4 w-4" />Dine in</span> }, { value: 'takeaway', label: <span className="inline-flex items-center gap-1.5"><Store className="h-4 w-4" />Takeaway</span> }]} />

          {mode === 'dine_in' && (
            <div>
              <div className="mb-2 flex items-center justify-between"><span className="text-[13px] font-semibold text-chocolate">Your table</span>{session?.tableLabel && <span className="inline-flex items-center gap-1 text-[12px] text-sage"><QrCode className="h-3.5 w-3.5" />From your QR code</span>}</div>
              <div className="grid grid-cols-5 gap-2">
                {info?.tables.map((t) => (
                  <button key={t.label} onClick={() => setTable(t.label)} title={`${t.zone} · ${t.seats} seats`} aria-pressed={table === t.label}
                    className={cx('rounded-xl py-2 text-[13px] font-semibold transition', table === t.label ? 'bg-espresso text-warm' : 'bg-cream text-chocolate hover:bg-latte/50')}>{t.label}</button>
                ))}
              </div>
              <div className="mt-1.5 text-[12px] text-coffee/80">{[...new Set(info?.tables.map((t) => `${t.label.replace(/d+$/, "")} = ${t.zone.toLowerCase()}`))].join(" · ")}</div>
            </div>
          )}

          <div>
            <label htmlFor="order-notes" className="mb-2 block text-[13px] font-semibold text-chocolate">Note for the team</label>
            <input id="order-notes" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Celebrating a birthday, bring water…" className="field" />
          </div>

          <div>
            <div className="mb-2 text-[13px] font-semibold text-chocolate">Payment</div>
            <div className="space-y-2">
              {PAY.map((p) => (
                <label key={p.id} className={cx('flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 transition', pay === p.id ? 'bg-cream shadow-[inset_0_0_0_1.5px_#B98255]' : 'bg-warm hover:bg-cream/60')}>
                  <input type="radio" name="pay" className="accent-[#79543D]" checked={pay === p.id} onChange={() => setPay(p.id)} />
                  <span><span className="block text-[14px] font-semibold">{p.label}</span><span className="text-[12px] text-coffee">{p.hint}</span></span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-latte/30 pt-4 text-[14px]">
            <Row label="Subtotal" value={inr(subtotal)} /><Row label="GST (5%)" value={inr(tax)} />
            <div className="flex justify-between pt-1 text-[17px] font-semibold"><span>Total</span><span>{inr(subtotal + tax)}</span></div>
            <div className="flex items-center gap-1.5 pt-1 text-[12.5px] text-coffee"><Clock className="h-3.5 w-3.5" />Ready in about {Math.max(maxPrep, status?.waitMinutes ?? 0)}–{Math.max(maxPrep, status?.waitMinutes ?? 0) + 3} min</div>
          </div>
          {error && <div role="alert" className="rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{error}</div>}
          <Button size="lg" className="w-full" loading={busy} onClick={place}>Place order · {inr(subtotal + tax)}</Button>
        </div>
      </div>
    </div>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => <div className="flex justify-between text-coffee"><span>{label}</span><span>{value}</span></div>;
