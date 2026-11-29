import { motion } from 'framer-motion';
import { Check, ChefHat, ClipboardCheck, Coffee, ReceiptText } from 'lucide-react';
import type { Order } from '@/lib/types';
import { clock, cx } from '@/lib/format';

const STEPS = [
  { id: 'placed', label: 'Order placed', icon: ReceiptText, at: (o: Order) => o.createdAt },
  { id: 'accepted', label: 'Accepted', icon: ClipboardCheck, at: (o: Order) => o.acceptedAt },
  { id: 'preparing', label: 'Preparing', icon: ChefHat, at: (o: Order) => o.preparingAt },
  { id: 'ready', label: 'Ready for pickup', icon: Coffee, at: (o: Order) => o.readyAt },
] as const;
const RANK: Record<string, number> = { placed: 0, accepted: 1, preparing: 2, ready: 3, completed: 4 };

export function OrderTimeline({ order, compact }: { order: Order; compact?: boolean }) {
  const rank = RANK[order.status] ?? -1;
  return (
    <ol className={cx('relative', compact ? 'flex items-center justify-between' : 'space-y-0')} aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = rank > i || (rank === 3 && i === 3) || rank === 4;
        const current = rank === i && rank < 3;
        const at = s.at(order);
        if (compact) {
          return (
            <li key={s.id} className="relative flex flex-1 flex-col items-center">
              {i > 0 && <span className="absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 bg-latte/40"><motion.span className="block h-full bg-caramel" initial={{ width: 0 }} animate={{ width: rank >= i ? '100%' : '0%' }} transition={{ duration: 0.6 }} /></span>}
              <span className={cx('relative z-10 grid h-8 w-8 place-items-center rounded-full transition-colors', done ? 'bg-caramel text-white' : current ? 'bg-espresso text-warm' : 'bg-cream text-coffee/60')}>
                {current && <span className="absolute inset-0 animate-ping rounded-full bg-espresso/30" />}
                {done ? <Check className="h-4 w-4" /> : <s.icon className="h-4 w-4" />}
              </span>
              <span className={cx('mt-1.5 text-center text-[10.5px] font-semibold leading-tight', done || current ? 'text-chocolate' : 'text-coffee/60')}>{s.label}</span>
            </li>
          );
        }
        return (
          <li key={s.id} className="relative flex gap-4 pb-7 last:pb-0">
            {i < STEPS.length - 1 && <span className="absolute left-5 top-10 h-[calc(100%-2.5rem)] w-0.5 bg-latte/40"><motion.span className="block w-full bg-caramel" initial={{ height: 0 }} animate={{ height: rank > i ? '100%' : '0%' }} transition={{ duration: 0.7 }} /></span>}
            <motion.span animate={current ? { scale: [1, 1.08, 1] } : { scale: 1 }} transition={{ repeat: current ? Infinity : 0, duration: 1.6 }}
              className={cx('relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full', done ? 'bg-caramel text-white' : current ? 'bg-espresso text-warm shadow-lift' : 'bg-cream text-coffee/50')}>
              {done ? <Check className="h-5 w-5" /> : <s.icon className="h-5 w-5" />}
            </motion.span>
            <div className="pt-1.5">
              <div className={cx('text-[15px] font-semibold', done || current ? 'text-espresso' : 'text-coffee/60')}>{s.label}</div>
              <div className="text-[12.5px] text-coffee">{at ? clock(at) : current ? 'In progress…' : 'Up next'}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
