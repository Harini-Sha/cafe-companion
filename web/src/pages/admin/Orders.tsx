import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Armchair, Clock, Store, TimerReset } from 'lucide-react';
import { Badge, Button, Segmented } from '@/components/ui';
import { cx, inr, minutesUntil, timeAgo } from '@/lib/format';
import type { Order, OrderStatus } from '@/lib/types';
import { adminApi, useAdmin } from './AdminApp';
import { Kpi, PageTitle } from './shared';

const COLS: { id: OrderStatus; label: string; next?: { status: OrderStatus; label: string } }[] = [
  { id: 'placed', label: 'Incoming', next: { status: 'accepted', label: 'Accept' } },
  { id: 'accepted', label: 'Accepted', next: { status: 'preparing', label: 'Start preparing' } },
  { id: 'preparing', label: 'Preparing', next: { status: 'ready', label: 'Mark ready' } },
  { id: 'ready', label: 'Ready for pickup', next: { status: 'completed', label: 'Collected' } },
];

export default function Orders() {
  const { orders, upsert } = useAdmin();
  const [filter, setFilter] = useState<'all' | 'dine_in' | 'takeaway'>('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 20_000); return () => clearInterval(t); }, []);

  const visible = orders.filter((o) => filter === 'all' || o.mode === filter);
  const active = visible.filter((o) => ['placed', 'accepted', 'preparing'].includes(o.status));
  const delayed = active.filter((o) => Date.now() > Date.parse(o.estimatedReadyAt));
  const queueMin = active.reduce((s, o) => s + Math.max(0, minutesUntil(o.estimatedReadyAt)), 0);

  const update = async (o: Order, body: { status?: OrderStatus; extendMinutes?: number }) => {
    setBusy(o.id + (body.status ?? 'x')); setError(null);
    try { const r = await adminApi<{ order: Order }>(`/orders/${o.id}`, { method: 'PATCH', body }); upsert(r.order); }
    catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <div>
      <PageTitle eyebrow="Service" title="Orders" action={<Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'dine_in', label: 'Dine in' }, { value: 'takeaway', label: 'Takeaway' }]} />} />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="In the queue" value={active.length} hint={`${visible.filter((o) => o.status === 'placed').length} waiting to be accepted`} />
        <Kpi label="Delayed" value={delayed.length} hint={delayed.length ? 'Past their estimated time' : 'All on time'} tone={delayed.length ? 'warn' : 'good'} />
        <Kpi label="Ready, not collected" value={visible.filter((o) => o.status === 'ready').length} />
        <Kpi label="Completed (12h)" value={visible.filter((o) => o.status === 'completed').length} hint={`~${queueMin} barista-min queued`} />
      </div>
      {error && <div role="alert" className="mb-4 rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{error}</div>}

      <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-4 md:mx-0 md:grid md:grid-cols-2 md:px-0 xl:grid-cols-4">
        {COLS.map((col) => {
          const list = visible.filter((o) => o.status === col.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return (
            <section key={col.id} className="w-[78vw] max-w-[320px] shrink-0 rounded-[24px] bg-cream/60 p-3 md:w-auto md:max-w-none" aria-label={col.label}>
              <div className="mb-3 flex items-center justify-between px-2 pt-1"><h2 className="font-sans text-[14px] font-bold">{col.label}</h2><span className="rounded-full bg-white px-2 text-[12px] font-bold text-coffee">{list.length}</span></div>
              <div className="space-y-2.5">
                <AnimatePresence initial={false}>
                  {list.map((o) => {
                    const late = col.id !== 'ready' && Date.now() > Date.parse(o.estimatedReadyAt);
                    return (
                      <motion.article key={o.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
                        className={cx('rounded-2xl bg-white p-3.5 shadow-soft', late && 'ring-2 ring-rose/40', col.id === 'placed' && 'ring-1 ring-caramel/50')}>
                        <div className="flex items-center justify-between">
                          <span className="font-display text-[20px]">{o.code}</span>
                          <span className="flex items-center gap-1 text-[12px] font-semibold text-coffee">{o.mode === 'dine_in' ? <><Armchair className="h-3.5 w-3.5" />{o.tableLabel ?? 'Counter'}</> : <><Store className="h-3.5 w-3.5" />Takeaway</>}</span>
                        </div>
                        <ul className="mt-2 space-y-1 text-[13px]">
                          {o.items.map((i) => (
                            <li key={i.id}><b>{i.quantity}×</b> {i.name}{(i.size || i.options.length || i.removed.length) ? <span className="block text-[11.5px] text-coffee">{[i.size, ...i.options, ...i.removed.map((r) => `no ${r.toLowerCase()}`)].filter(Boolean).join(' · ')}</span> : null}
                              {i.instructions && <span className="block text-[11.5px] italic text-caramel">“{i.instructions}”</span>}</li>
                          ))}
                        </ul>
                        {o.notes && <p className="mt-2 rounded-xl bg-cream/70 px-2.5 py-1.5 text-[12px] text-chocolate">{o.notes}</p>}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-coffee">
                          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{timeAgo(o.createdAt)}</span>
                          {col.id !== 'ready' && (late ? <Badge tone="rose"><AlertTriangle className="h-3 w-3" />Late</Badge> : <span>· ETA {minutesUntil(o.estimatedReadyAt)}m</span>)}
                          <span className="ml-auto">{inr(o.total)}{o.payment.status === 'paid' ? ' · paid' : ''}</span>
                        </div>
                        <div className="mt-3 flex gap-1.5">
                          {col.next && <Button size="sm" className="flex-1" loading={busy === o.id + col.next.status} onClick={() => update(o, { status: col.next!.status })}>{col.next.label}</Button>}
                          {col.id !== 'ready' && <Button size="sm" variant="soft" aria-label="Add 5 minutes" title="Add 5 minutes to the estimate" onClick={() => update(o, { extendMinutes: 5 })}><TimerReset className="h-3.5 w-3.5" />+5</Button>}
                          {col.id === 'placed' && <Button size="sm" variant="danger" loading={busy === o.id + 'cancelled'} onClick={() => update(o, { status: 'cancelled' })}>✕</Button>}
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
                {list.length === 0 && <div className="rounded-2xl border border-dashed border-latte/60 px-3 py-6 text-center text-[12.5px] text-coffee/70">Nothing here</div>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
