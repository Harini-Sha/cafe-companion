import { Link } from 'react-router-dom';
import { ReceiptText } from 'lucide-react';
import { Badge, Button, EmptyState, LinkButton } from '@/components/ui';
import { useApp } from '@/state/app';
import { clock, inr, STATUS_LABEL, timeAgo } from '@/lib/format';

export default function History() {
  const { orders, menu, addToCart, toast, user } = useApp();
  if (!orders.length) return <EmptyState icon={<ReceiptText className="h-8 w-8" />} title="No orders yet" body="Orders from this visit appear here. Sign in to keep your history across visits." action={<LinkButton to="/menu">Browse the menu</LinkButton>} />;
  return (
    <div className="mx-auto max-w-2xl pt-6 md:pt-10">
      <div className="eyebrow">Order history</div>
      <h1 className="mt-2 text-[34px]">Your orders</h1>
      {!user && <p className="mt-2 text-[14px] text-coffee">Showing this visit. Sign in from the account menu to keep favourites across visits.</p>}
      <ul className="mt-6 space-y-3">
        {orders.map((o) => (
          <li key={o.id} className="rounded-3xl bg-white/75 p-5 shadow-soft">
            <div className="flex items-center justify-between gap-3">
              <Link to={`/orders/${o.id}`} className="font-display text-[19px] hover:text-caramel">Order {o.code}</Link>
              <Badge tone={o.status === 'cancelled' ? 'rose' : o.status === 'completed' || o.status === 'ready' ? 'sage' : 'caramel'}>{STATUS_LABEL[o.status]}</Badge>
            </div>
            <p className="mt-1 text-[14px] text-chocolate">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-[12.5px] text-coffee">{inr(o.total)} · {clock(o.createdAt)} ({timeAgo(o.createdAt)})</span>
              <Button size="sm" variant="soft" onClick={() => {
                o.items.forEach((it) => { if (menu?.items.find((m) => m.id === it.menuItemId)?.available) addToCart({ menuItemId: it.menuItemId, name: it.name, quantity: it.quantity, size: it.size, options: it.options, removed: it.removed, instructions: it.instructions, unitPrice: it.unitPrice }); });
                toast({ title: 'Added to your order', tone: 'success', action: { label: 'Cart', to: '/order' } });
              }}>Reorder</Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
