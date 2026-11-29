import { NavLink, Link, useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Coffee, Home, Hourglass, ShoppingBag, Sparkles, Users, Activity, UserRound, ChevronDown } from 'lucide-react';
import { CartCatch } from '@/components/BeanDrop';
import { useState } from 'react';
import { activeOrder, useApp } from '@/state/app';
import { cx, minutesUntil, STATUS_LABEL } from '@/lib/format';
import { Button, Skeleton } from '@/components/ui';
import { AccountSheet } from '@/pages/customer/Account';
import { WelcomeStep } from '@/components/ConnectOptIn';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/menu', label: 'Menu', icon: Coffee },
  { to: '/order', label: 'Order', icon: ShoppingBag },
  { to: '/waits', label: 'Waits', icon: Hourglass },
  { to: '/connect', label: 'Connect', icon: Users },
];

export function Logo({ small }: { small?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cx('grid place-items-center rounded-xl bg-espresso text-latte', small ? 'h-7 w-7' : 'h-8 w-8')}>
        <svg viewBox="0 0 24 24" className="h-4 w-4"><ellipse cx="12" cy="12" rx="6" ry="8.5" transform="rotate(-28 12 12)" fill="currentColor" /><path d="M9.5 5.5c3.5 3 1.5 9 5 13" stroke="#3B241B" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
      </span>
      <span className="whitespace-nowrap font-display text-[17px] font-medium tracking-tight text-espresso max-[330px]:hidden">Café Companion</span>
    </span>
  );
}

export default function CustomerLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const { info, cart, orders, bootError, boot, user } = useApp();
  const [account, setAccount] = useState(false);
  const count = cart.reduce((n, l) => n + l.quantity, 0);
  const live = activeOrder(orders);
  const showPill = live && !location.pathname.startsWith('/orders/') && location.pathname !== '/waits';

  if (bootError) {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div>
          <div className="eyebrow mb-3">Café Companion</div>
          <h1 className="text-3xl">We couldn't reach the café</h1>
          <p className="mx-auto mt-3 max-w-sm text-coffee">{bootError}</p>
          <Button className="mt-6" onClick={() => boot()}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-28 md:pb-12">
      <header className="sticky top-0 z-40 border-b border-latte/20 bg-warm/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Link to="/" aria-label="Home" className="shrink-0"><Logo /></Link>
            {info && (
              <Link to="/cafes" title="Switch café" className="hidden min-w-0 items-center gap-1 rounded-full bg-cream/80 px-3 py-1.5 text-[12.5px] font-semibold text-chocolate transition hover:bg-latte/50 sm:inline-flex">
                <span className="truncate">{info.cafe.name}</span><ChevronDown className="h-3.5 w-3.5 shrink-0 text-coffee" />
              </Link>
            )}
          </div>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('relative rounded-full px-4 py-2 text-[14px] font-medium transition-colors', isActive ? 'text-espresso' : 'text-coffee hover:text-espresso')}>
                {({ isActive }) => (<>{isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-full bg-cream" />}{n.label}</>)}
              </NavLink>
            ))}
            <NavLink to="/pulse" className={({ isActive }) => cx('rounded-full px-4 py-2 text-[14px] font-medium', isActive ? 'bg-cream text-espresso' : 'text-coffee hover:text-espresso')}>Pulse</NavLink>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/pulse" className="grid h-10 w-10 place-items-center rounded-full bg-white/80 text-chocolate shadow-soft md:hidden" aria-label="Café Pulse"><Activity className="h-[18px] w-[18px]" /></Link>
            <Link to="/order" data-cart-target="" className="hidden h-10 items-center gap-2 whitespace-nowrap rounded-full bg-espresso pl-4 pr-1.5 text-[13px] font-semibold text-warm shadow-lift transition hover:bg-chocolate md:inline-flex">
              <CartCatch><ShoppingBag className="h-4 w-4" /></CartCatch>Your order<span className="grid h-7 min-w-7 place-items-center rounded-full bg-caramel px-1.5 text-[12px] text-espresso">{count}</span>
            </Link>
            <button onClick={() => setAccount(true)} className="flex h-10 items-center gap-2 rounded-full bg-white/80 pl-2.5 pr-3 text-[13px] font-semibold text-chocolate shadow-soft hover:bg-cream" aria-label="Your account">
              <UserRound className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">{user ? user.name : 'Guest'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 md:px-6">
        {!info ? (
          <div className="space-y-4 pt-8"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-72" /><Skeleton className="h-40" /></div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
              {outlet}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <AnimatePresence>
        {showPill && live && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="fixed inset-x-0 bottom-[84px] z-30 flex justify-center px-4 md:bottom-6">
            <Link to={`/orders/${live.id}`} className="flex items-center gap-3 rounded-full bg-espresso py-2 pl-2 pr-5 text-warm shadow-lift">
              <span className="relative grid h-9 w-9 place-items-center rounded-full bg-caramel text-[12px] font-bold text-espresso">
                {live.status !== 'ready' && <span className="absolute inset-0 animate-ping rounded-full bg-caramel/50" />}
                {live.code}
              </span>
              <span className="text-[13px]"><b className="font-semibold">{STATUS_LABEL[live.status]}</b>{live.status !== 'ready' && <span className="text-latte"> · ~{minutesUntil(live.estimatedReadyAt)} min</span>}</span>
              <Sparkles className="h-4 w-4 text-latte" />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-latte/25 bg-warm/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors', isActive ? 'text-espresso' : 'text-coffee/70')}>
              {({ isActive }) => (
                <>
                  <span className="relative" {...(n.to === "/order" ? { "data-cart-target": "" } : {})}>
                    <CartCatch><n.icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.2 : 1.8} /></CartCatch>
                    {n.to === '/order' && count > 0 && <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-caramel px-1 text-[10px] text-white">{count}</span>}
                  </span>
                  {n.label}
                  {isActive && <motion.span layoutId="tab-dot" className="absolute top-0 h-0.5 w-8 rounded-full bg-caramel" />}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
      <AccountSheet open={account} onClose={() => setAccount(false)} />
      <WelcomeStep />
    </div>
  );
}
