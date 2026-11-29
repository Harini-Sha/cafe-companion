import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ReceiptText, ShieldCheck } from 'lucide-react';
import { Button, Segmented, Sheet } from '@/components/ui';
import { useApp } from '@/state/app';
import { api } from '@/lib/api';

export function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, slug, token, setToken, setUser, toast, loadOrders, session } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await api<{ token: string; user: { id: string; name: string; email: string } }>(`/cafes/${slug}/auth/${mode}`, { token, body: mode === 'register' ? form : { email: form.email, password: form.password } });
      setToken(r.token); setUser(r.user); await loadOrders();
      toast({ title: `Welcome${mode === 'login' ? ' back' : ''}, ${r.user.name}`, tone: 'success' });
      setForm({ name: '', email: '', password: '' });
      onClose();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  const logout = async () => {
    const r = await api<{ token: string }>(`/cafes/${slug}/auth/logout`, { method: 'POST', token });
    setToken(r.token); setUser(null); await loadOrders();
    toast({ title: 'Signed out', body: 'You can keep ordering as a guest.' });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} label="Account">
      <div className="p-6 md:p-8">
        <div className="eyebrow">Your account</div>
        {user ? (
          <>
            <h2 className="mt-1 text-[26px]">Hi, {user.name}</h2>
            <p className="mt-1 text-[14px] text-coffee">{user.email}</p>
            <div className="mt-6 grid gap-2">
              <Link to="/orders" onClick={onClose} className="flex items-center gap-3 rounded-2xl bg-cream/70 p-4 font-semibold hover:bg-cream"><ReceiptText className="h-5 w-5 text-caramel" />Order history & favourites</Link>
              <Button variant="soft" onClick={logout} className="mt-2"><LogOut className="h-4 w-4" />Sign out</Button>
            </div>
          </>
        ) : (
          <>
            <h2 className="mt-1 text-[26px]">You're ordering as a guest</h2>
            <p className="mt-1 text-[14px] text-coffee">Optional: sign in to keep your order history and reorder favourites on your next visit.{session?.tableLabel ? ` Current table: ${session.tableLabel}.` : ''}</p>
            <Segmented className="mt-5" value={mode} onChange={setMode} options={[{ value: 'login', label: 'Sign in' }, { value: 'register', label: 'Create account' }]} />
            <form onSubmit={submit} className="mt-4 space-y-3">
              {mode === 'register' && <input required className="field" placeholder="First name" autoComplete="given-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
              <input required type="email" className="field" placeholder="Email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <input required type="password" minLength={8} className="field" placeholder="Password (8+ characters)" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              {error && <div role="alert" className="rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{error}</div>}
              <Button type="submit" className="w-full" size="lg" loading={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</Button>
            </form>
            <p className="mt-4 flex items-start gap-2 text-[12.5px] text-coffee"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" />We never share your identity with other guests. Connect profiles are always anonymous.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}
