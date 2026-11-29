import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui';
import { Logo } from '@/components/layout/CustomerLayout';
import { BeanRain } from '@/components/BeanDrop';
import { api } from '@/lib/api';
import { cx } from '@/lib/format';
import { useAdmin } from './AdminApp';

const STEPS = ['Your café', 'Your account', 'Your menu'];

/** Self-serve onboarding: any café can create its own space. */
export default function Signup() {
  const setAuth = useAdmin((s) => s.setAuth);
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [cafe, setCafe] = useState({ name: '', location: '', tagline: '', openHours: '8:00 am – 10:00 pm', tables: 10 });
  const [owner, setOwner] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 0) { setStep(1); return; }
    setBusy(true); setError(null);
    try {
      const r = await api<Parameters<typeof setAuth>[0]>('/cafes', { body: { cafe, owner } });
      setAuth(r);
      nav('/admin/menu?import=1');
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-10">
      <BeanRain count={10} className="opacity-50" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative w-full max-w-lg">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <ol className="mb-5 flex items-center justify-center gap-2 text-[12.5px] font-semibold">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className={cx('grid h-6 w-6 place-items-center rounded-full', i < step ? 'bg-sage text-white' : i === step ? 'bg-espresso text-warm' : 'bg-cream text-coffee')}>{i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
              <span className={i === step ? 'text-espresso' : 'text-coffee'}>{s}</span>
              {i < STEPS.length - 1 && <span className="h-px w-5 bg-latte" />}
            </li>
          ))}
        </ol>
        <form onSubmit={submit} className="rounded-[28px] bg-white/85 p-7 shadow-lift backdrop-blur">
          {step === 0 ? (
            <>
              <div className="eyebrow">Bring your café</div>
              <h1 className="mt-1 text-[28px] leading-tight">Tell us about your café</h1>
              <p className="mt-1 text-[14px] text-coffee">You’ll add your menu next — paste it as text and we’ll explain every item for your guests.</p>
              <div className="mt-6 space-y-3">
                <input required minLength={2} maxLength={60} className="field" placeholder="Café name" value={cafe.name} onChange={(e) => setCafe({ ...cafe, name: e.target.value })} />
                <input required minLength={2} maxLength={120} className="field" placeholder="Area, city" value={cafe.location} onChange={(e) => setCafe({ ...cafe, location: e.target.value })} />
                <input maxLength={120} className="field" placeholder="One-line tagline (optional)" value={cafe.tagline} onChange={(e) => setCafe({ ...cafe, tagline: e.target.value })} />
                <div className="grid grid-cols-[1fr_120px] gap-3">
                  <input maxLength={60} className="field" placeholder="Opening hours" value={cafe.openHours} onChange={(e) => setCafe({ ...cafe, openHours: e.target.value })} />
                  <label className="relative"><span className="sr-only">Number of tables</span><input type="number" min={1} max={80} className="field pr-14" value={cafe.tables} onChange={(e) => setCafe({ ...cafe, tables: Math.max(1, Math.min(80, Number(e.target.value) || 1)) })} /><span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] text-coffee">tables</span></label>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="eyebrow">{cafe.name}</div>
              <h1 className="mt-1 text-[28px] leading-tight">Create the owner account</h1>
              <p className="mt-1 text-[14px] text-coffee">You can invite baristas later. Only your team can see the dashboard.</p>
              <div className="mt-6 space-y-3">
                <input required maxLength={60} autoComplete="name" className="field" placeholder="Your name" value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} />
                <input required type="email" autoComplete="email" className="field" placeholder="Work email" value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} />
                <input required type="password" minLength={8} autoComplete="new-password" className="field" placeholder="Password (8+ characters)" value={owner.password} onChange={(e) => setOwner({ ...owner, password: e.target.value })} />
              </div>
            </>
          )}
          {error && <div role="alert" className="mt-4 rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{error}</div>}
          <div className="mt-6 flex gap-2">
            {step === 1 && <Button type="button" variant="ghost" size="lg" onClick={() => setStep(0)}>Back</Button>}
            <Button type="submit" size="lg" className="flex-1" loading={busy}>{step === 0 ? 'Continue' : 'Create café & add menu'}</Button>
          </div>
        </form>
        <p className="mt-4 text-center text-[13px] text-coffee">Already on Café Companion? <Link to="/admin/login" className="font-semibold text-caramel">Sign in</Link></p>
      </motion.div>
    </div>
  );
}
