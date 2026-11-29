import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import CustomerLayout from '@/components/layout/CustomerLayout';
import { Spinner, Toaster } from '@/components/ui';
import { useApp } from '@/state/app';
import Home from '@/pages/customer/Home';
import Menu from '@/pages/customer/Menu';
import Order from '@/pages/customer/Order';
import Tracking from '@/pages/customer/Tracking';
import Waits from '@/pages/customer/Waits';
import Connect from '@/pages/customer/Connect';
import Pulse from '@/pages/customer/Pulse';
import History from '@/pages/customer/History';
import Cafes from '@/pages/Cafes';
import { BeanDropLayer } from '@/components/BeanDrop';

// The owner dashboard (and Recharts) load only when staff open it.
const AdminApp = lazy(() => import('@/pages/admin/AdminApp'));

/** QR entry: /t/:slug/:table — starts a session at that table. */
function TableEntry() {
  const { slug, table } = useParams();
  const boot = useApp((s) => s.boot);
  const toast = useApp((s) => s.toast);
  const nav = useNavigate();
  useEffect(() => {
    boot({ slug, table }).then(() => {
      toast({ title: `Welcome to table ${table}`, body: 'Orders from this session will be brought to your table.', tone: 'success' });
      nav('/', { replace: true });
    });
  }, [slug, table, boot, nav, toast]);
  return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
}

/** Direct link to a café: /c/:slug */
function CafeEntry() {
  const { slug } = useParams();
  const boot = useApp((s) => s.boot);
  const nav = useNavigate();
  useEffect(() => { boot({ slug }).then(() => nav('/', { replace: true })); }, [slug, boot, nav]);
  return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
}

let booted = false;
function CustomerRoot() {
  const boot = useApp((s) => s.boot);
  useEffect(() => { if (!booted) { booted = true; if (!useApp.getState().info) void boot(); } }, [boot]);
  return <CustomerLayout />;
}

export default function App() {
  return (
    <>
      <Toaster />
      <BeanDropLayer />
      <Routes>
        <Route path="/t/:slug/:table" element={<TableEntry />} />
        <Route path="/cafes" element={<Cafes />} />
        <Route path="/c/:slug" element={<CafeEntry />} />
        <Route path="/admin/*" element={<Suspense fallback={<div className="grid min-h-screen place-items-center"><Spinner /></div>}><AdminApp /></Suspense>} />
        <Route element={<CustomerRoot />}>
          <Route index element={<Home />} />
          <Route path="menu" element={<Menu />} />
          <Route path="order" element={<Order />} />
          <Route path="orders" element={<History />} />
          <Route path="orders/:id" element={<Tracking />} />
          <Route path="waits" element={<Waits />} />
          <Route path="connect" element={<Connect />} />
          <Route path="pulse" element={<Pulse />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}
