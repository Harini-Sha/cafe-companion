import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Hourglass, PartyPopper, Repeat, XCircle } from 'lucide-react';
import { Button, EmptyState, LinkButton, Skeleton } from '@/components/ui';
import { OrderTimeline } from '@/components/OrderTimeline';
import { useApp } from '@/state/app';
import { api } from '@/lib/api';
import { clock, inr, minutesUntil, STATUS_LABEL } from '@/lib/format';
import type { Order } from '@/lib/types';

export function useCountdown(iso?: string) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 15_000); return () => clearInterval(t); }, []);
  return iso ? minutesUntil(iso) : 0;
}

export default function Tracking() {
  const { id } = useParams();
  const { orders, slug, token, upsertOrder, toast, menu, addToCart } = useApp();
  const order = orders.find((o) => o.id === id);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const mins = useCountdown(order?.estimatedReadyAt);

  useEffect(() => {
    if (order || !token) return;
    api<{ order: Order }>(`/cafes/${slug}/orders/${id}`, { token }).then((r) => upsertOrder(r.order)).catch(() => setMissing(true));
  }, [order, id, slug, token, upsertOrder]);

  if (missing) return <EmptyState icon={<XCircle className="h-8 w-8" />} title="We couldn't find that order" body="It may belong to a different café session." action={<LinkButton to="/orders">Your orders</LinkButton>} />;
  if (!order) return <div className="mx-auto max-w-xl space-y-4 pt-10"><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

  const ready = order.status === 'ready' || order.status === 'completed';
  const cancelled = order.status === 'cancelled';

  const cancel = async () => {
    setBusy(true);
    try { const r = await api<{ order: Order }>(`/cafes/${slug}/orders/${order.id}/cancel`, { method: 'POST', token }); upsertOrder(r.order); toast({ title: 'Order cancelled' }); }
    catch (e) { toast({ title: 'Could not cancel', body: (e as Error).message, tone: 'error' }); }
    finally { setBusy(false); }
  };
  const reorder = () => {
    order.items.forEach((it) => { if (menu?.items.find((m) => m.id === it.menuItemId)?.available) addToCart({ menuItemId: it.menuItemId, name: it.name, quantity: it.quantity, size: it.size, options: it.options, removed: it.removed, instructions: it.instructions, unitPrice: it.unitPrice }); });
    toast({ title: 'Added to your order', tone: 'success', action: { label: 'Cart', to: '/order' } });
  };

  return (
    <div className="mx-auto max-w-3xl pt-6 md:pt-10">
      <motion.div layout className={`relative overflow-hidden rounded-[32px] p-7 md:p-9 ${ready ? 'bg-sage text-white' : cancelled ? 'bg-cream' : 'bg-espresso text-warm'}`}>
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-[0.16em] opacity-70">Order {order.code} · {order.mode === 'dine_in' ? `Table ${order.tableLabel ?? '—'}` : 'Takeaway'}</div>
            <h1 className="mt-2 text-[34px] leading-tight md:text-[44px]">
              {cancelled ? 'Order cancelled' : ready ? (order.mode === 'dine_in' ? 'Ready — enjoy!' : 'Ready for pickup') : STATUS_LABEL[order.status]}
            </h1>
            {!ready && !cancelled && (
              <p className="mt-2 text-[15px] opacity-80">{order.delayed ? 'Running a few minutes behind — thanks for your patience.' : `About ${mins} minute${mins === 1 ? '' : 's'} to go · ready around ${clock(order.estimatedReadyAt)}`}</p>
            )}
            {ready && <p className="mt-2 text-[15px] opacity-90">{order.mode === 'dine_in' ? 'Collect at the counter, or we will bring it to your table.' : 'Show code ' + order.code + ' at the counter.'}</p>}
          </div>
          {!cancelled && (
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-white/15 font-display text-[34px]">
              {ready ? <PartyPopper className="h-9 w-9" /> : mins}
              {!ready && <span className="-mt-3 text-[11px] font-sans font-semibold opacity-70">min</span>}
            </div>
          )}
        </div>
        {!cancelled && <div className="relative mt-7 rounded-3xl bg-white/95 p-4 text-espresso"><OrderTimeline order={order} compact /></div>}
      </motion.div>

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-[1fr_1fr]">
        {!ready && !cancelled ? (
          <Link to="/waits" className="group rounded-[28px] bg-cream/80 p-6 transition hover:bg-cream">
            <Hourglass className="h-6 w-6 text-caramel" />
            <div className="mt-3 font-display text-[22px]">Make the wait better</div>
            <p className="mt-1 text-[14px] text-coffee">A quick coffee quiz, what's happening today, or meet someone who shares your interests.</p>
            <span className="mt-4 inline-block text-[14px] font-semibold text-caramel transition-transform group-hover:translate-x-1">Explore →</span>
          </Link>
        ) : (
          <div className="rounded-[28px] bg-cream/80 p-6">
            <div className="font-display text-[22px]">How was it?</div>
            <p className="mt-1 text-[14px] text-coffee">A two-tap reaction helps the team keep things lovely.</p>
            <LinkButton to="/pulse" className="mt-4" variant="secondary">Share quick feedback</LinkButton>
          </div>
        )}
        <div className="rounded-[28px] bg-white/75 p-6 shadow-soft">
          <div className="eyebrow mb-3">Your items</div>
          <ul className="space-y-2 text-[14px]">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span><b className="font-semibold">{i.quantity}×</b> {i.name}<span className="block text-[12px] text-coffee">{[i.size, ...i.options, ...i.removed.map((r) => `no ${r.toLowerCase()}`)].filter(Boolean).join(' · ')}</span></span>
                <span className="text-chocolate">{inr(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-latte/30 pt-3 font-semibold"><span>Total</span><span>{inr(order.total)}</span></div>
          <div className="mt-1 text-[12px] text-coffee">{order.payment.method === 'pay_at_counter' ? 'Pay at the counter' : 'Paid (demo)'} · placed {clock(order.createdAt)}</div>
          <div className="mt-4 flex gap-2">
            <Button size="sm" variant="soft" onClick={reorder}><Repeat className="h-3.5 w-3.5" />Order again</Button>
            {order.status === 'placed' && <Button size="sm" variant="danger" loading={busy} onClick={cancel}>Cancel</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}
