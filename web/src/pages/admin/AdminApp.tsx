import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, BarChart3, ClipboardList, LayoutGrid, LogOut, UtensilsCrossed, ExternalLink } from 'lucide-react';
import { api, connectSocket, storage } from '@/lib/api';
import { cx } from '@/lib/format';
import { Button } from '@/components/ui';
import { Logo } from '@/components/layout/CustomerLayout';
import type { Order } from '@/lib/types';
import Overview from './Overview';
import Orders from './Orders';
import MenuAdmin from './MenuAdmin';
import Intelligence from './Intelligence';
import LivePulse from './LivePulse';
import Signup from './Signup';
import { Link } from 'react-router-dom';

interface StaffAuth { token: string; staff: { id: string; name: string; email: string; role: 'staff' | 'admin' }; cafe: { slug: string; name: string; location: string } }

interface AdminState {
  auth: StaffAuth | null;
  orders: Order[];
  pulseTick: number;
  setAuth: (a: StaffAuth | null) => void;
  setOrders: (o: Order[]) => void;
  upsert: (o: Order) => void;
  bumpPulse: () => void;
}

const readAuth = (): StaffAuth | null => { try { return JSON.parse(storage.get('cc.staff') ?? 'null'); } catch { return null; } };

export const useAdmin = create<AdminState>((set) => ({
  auth: readAuth(),
  orders: [],
  pulseTick: 0,
  setAuth: (auth) => { storage.set('cc.staff', auth ? JSON.stringify(auth) : null); set({ auth }); },
  setOrders: (orders) => set({ orders }),
  upsert: (o) => set((s) => ({ orders: s.orders.some((x) => x.id === o.id) ? s.orders.map((x) => (x.id === o.id ? o : x)) : [...s.orders, o] })),
  bumpPulse: () => set((s) => ({ pulseTick: s.pulseTick + 1 })),
}));

/** Staff API helper scoped to the signed-in café. Signs out on 401. */
export async function adminApi<T>(path: string, opts: { method?: string; body?: unknown } = {}) {
  const auth = useAdmin.getState().auth;
  if (!auth) throw new Error('Not signed in');
  try {
    return await api<T>(`/cafes/${auth.cafe.slug}/admin${path}`, { ...opts, token: auth.token });
  } catch (e) {
    const status = (e as { status?: number }).status;
    if (status === 401 || (status === 403 && (e as { code?: string }).code === 'tenant_mismatch')) useAdmin.getState().setAuth(null);
    throw e;
  }
}

const NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/pulse', label: 'Live pulse', icon: Activity },
  { to: '/admin/intelligence', label: 'Intelligence', icon: BarChart3 },
  { to: '/admin/menu', label: 'Menu', icon: UtensilsCrossed },
];

export default function AdminApp() {
  const auth = useAdmin((s) => s.auth);
  const { pathname } = useLocation();
  if (!auth && pathname !== '/admin/login' && pathname !== '/admin/signup') return <Navigate to="/admin/login" replace />;
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="signup" element={<Signup />} />
      <Route path="*" element={<Shell />} />
    </Routes>
  );
}

function Shell() {
  const { auth, setAuth, setOrders, upsert, bumpPulse, orders } = useAdmin();
  const location = useLocation();
  useEffect(() => {
    if (!auth) return;
    adminApi<{ orders: Order[] }>('/orders').then((r) => setOrders(r.orders)).catch(() => undefined);
    return connectSocket(auth.token, (type, data) => {
      if (type === 'hello') adminApi<{ orders: Order[] }>('/orders').then((r) => setOrders(r.orders)).catch(() => undefined);
      if (type === 'order.created' || type === 'order.updated') upsert(data as Order);
      if (type === 'pulse.updated') bumpPulse();
    });
  }, [auth, setOrders, upsert, bumpPulse]);
  if (!auth) return null;
  const incoming = orders.filter((o) => o.status === 'placed').length;

  return (
    <div className="min-h-screen bg-warm lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 z-30 flex items-center gap-2 border-b border-latte/25 bg-warm/90 px-4 py-3 backdrop-blur lg:h-screen lg:flex-col lg:items-stretch lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
        <div className="hidden lg:block lg:px-2"><Logo small /><div className="mt-5 rounded-2xl bg-cream/70 p-3"><div className="font-display text-[16px]">{auth.cafe.name}</div><div className="text-[12px] text-coffee">{auth.cafe.location}</div></div></div>
        <nav className="no-scrollbar flex flex-1 gap-1 overflow-x-auto lg:mt-6 lg:flex-none lg:flex-col" aria-label="Dashboard">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('relative flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors', isActive ? 'text-espresso' : 'text-coffee hover:text-espresso')}>
              {({ isActive }) => (<>{isActive && <motion.span layoutId="admin-nav" className="absolute inset-0 -z-10 rounded-xl bg-cream" />}<n.icon className="h-[18px] w-[18px]" />{n.label}{n.to === '/admin/orders' && incoming > 0 && <span className="ml-auto rounded-full bg-caramel px-1.5 text-[11px] font-bold text-white">{incoming}</span>}</>)}
            </NavLink>
          ))}
        </nav>
        <div className="hidden lg:mt-auto lg:block lg:space-y-2 lg:px-2">
          <a href={`/c/${auth.cafe.slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-[13px] text-coffee hover:text-espresso"><ExternalLink className="h-4 w-4" />Open guest app</a>
          <div className="border-t border-latte/30 pt-3 text-[13px]"><div className="font-semibold">{auth.staff.name}</div><div className="text-[12px] capitalize text-coffee">{auth.staff.role}</div></div>
          <button onClick={() => setAuth(null)} className="flex items-center gap-2 text-[13px] font-semibold text-coffee hover:text-rose"><LogOut className="h-4 w-4" />Sign out</button>
        </div>
        <button onClick={() => setAuth(null)} className="shrink-0 rounded-full p-2 text-coffee lg:hidden" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
      </aside>
      <main className="min-w-0 px-4 py-6 md:px-8 md:py-8">
        <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
          <Routes>
            <Route index element={<Overview />} />
            <Route path="orders" element={<Orders />} />
            <Route path="menu" element={<MenuAdmin />} />
            <Route path="intelligence" element={<Intelligence />} />
            <Route path="pulse" element={<LivePulse />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </motion.div>
      </main>
    </div>
  );
}

function Login() {
  const setAuth = useAdmin((s) => s.setAuth);
  const auth = useAdmin((s) => s.auth);
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState<{ email: string; role: string; cafe: string }[]>([]);
  const [demoPass, setDemoPass] = useState<string | null>(null);
  useEffect(() => { if (auth) nav('/admin', { replace: true }); }, [auth, nav]);
  useEffect(() => { api<{ accounts: { email: string; role: string; cafe: string }[]; password: string | null }>('/staff/demo-accounts').then((r) => { setDemo(r.accounts); setDemoPass(r.password); }).catch(() => undefined); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { setAuth(await api<StaffAuth>('/staff/login', { body: { email, password } })); nav('/admin'); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <form onSubmit={submit} className="rounded-[28px] bg-white/80 p-7 shadow-lift">
          <div className="eyebrow">Café team</div>
          <h1 className="mt-1 text-[28px]">Sign in to your dashboard</h1>
          <div className="mt-6 space-y-3">
            <input required type="email" autoComplete="username" placeholder="Work email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input required type="password" autoComplete="current-password" placeholder="Password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <div role="alert" className="mt-3 rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{error}</div>}
          <Button type="submit" size="lg" className="mt-5 w-full" loading={busy}>Sign in</Button>
        </form>
        <p className="mt-4 text-center text-[13px] text-coffee">New café? <Link to="/admin/signup" className="font-semibold text-caramel">Bring your café onto Café Companion</Link></p>
        {demo.length > 0 && (
          <div className="mt-4 rounded-3xl bg-cream/70 p-4 text-[13px] text-chocolate">
            <div className="font-semibold">Demo mode accounts</div>
            <p className="text-coffee">{demoPass ? <>Demo password: <code className="rounded bg-white px-1">{demoPass}</code>. Tap an account to fill it in.</> : <>Password is the <code className="rounded bg-white px-1">DEMO_STAFF_PASSWORD</code> from your .env (see .env.example). Tap to fill the email.</>}</p>
            <div className="mt-2 grid gap-1">
              {demo.map((d) => <button key={d.email} onClick={() => { setEmail(d.email); if (demoPass) setPassword(demoPass); }} className="flex justify-between rounded-xl px-2 py-1.5 text-left hover:bg-white"><span>{d.email}</span><span className="text-coffee">{d.role} · {d.cafe}</span></button>)}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
