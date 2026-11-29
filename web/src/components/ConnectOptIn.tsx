import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeOff, MapPinOff, LogOut, Users, Sparkles } from 'lucide-react';
import { Button, Chip, Sheet } from '@/components/ui';
import { api, storage } from '@/lib/api';
import { cx } from '@/lib/format';
import { useApp } from '@/state/app';
import type { Profile, SelfSession } from '@/lib/types';

export const INTEREST_ICON: Record<string, string> = { Technology: '💻', Startups: '🚀', Books: '📚', Art: '🎨', Photography: '📷', Music: '🎧', Gaming: '🎮', Travel: '🧭', Entrepreneurship: '💡', Design: '✏️', Coffee: '☕', Writing: '✍️' };

/** Interest picker with live "N here" counts. Used by the welcome step and sign-up. */
export function InterestPicker({ value, onChange, counts }: { value: string[]; onChange: (v: string[]) => void; counts?: Record<string, number> }) {
  const all = useApp((s) => s.info?.interests ?? []);
  return (
    <div className="flex flex-wrap gap-2">
      {all.map((i) => {
        const on = value.includes(i);
        return (
          <Chip key={i} active={on} onClick={() => onChange(on ? value.filter((x) => x !== i) : value.length >= 6 ? value : [...value, i])}>
            <span>{INTEREST_ICON[i]}</span>{i}
            {(counts?.[i] ?? 0) > 0 && <span className={cx('text-[11px]', on ? 'text-latte' : 'text-coffee/60')}>{counts![i]} here</span>}
          </Chip>
        );
      })}
    </div>
  );
}

/** Saves the opt-in; returns how many discoverable guests share an interest. */
export async function saveConnectOptIn(slug: string, token: string, interests: string[], vibe?: string) {
  const r = await api<{ session: SelfSession }>(`/cafes/${slug}/connect/profile`, { method: 'PUT', token, body: { discoverable: true, interests, vibe: vibe?.trim() || undefined } });
  const c = await api<{ people: Profile[] }>(`/cafes/${slug}/connect`, { token });
  return { session: r.session, matches: c.people.filter((p) => p.shared.length > 0).length };
}

const welcomedKey = (slug: string, sessionId: string) => `cc.welcomed.${slug}.${sessionId}`;

/**
 * First-visit welcome: asks — optionally — whether the guest is open to meeting
 * people here, and which interests. Shown once per café session; easy to skip.
 */
export function WelcomeStep() {
  const { info, session, slug, token, setSession, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'ask' | 'pick' | 'done'>('ask');
  const [picked, setPicked] = useState<string[]>([]);
  const [vibe, setVibe] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [matches, setMatches] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!info || !session || !token) return;
    if (session.discoverable || storage.get(welcomedKey(slug, session.id))) return;
    const t = setTimeout(() => setOpen(true), 1200); // let the hero land first
    api<{ interestCounts: Record<string, number> }>(`/cafes/${slug}/connect`, { token }).then((r) => setCounts(r.interestCounts)).catch(() => undefined);
    return () => clearTimeout(t);
  }, [info, session, slug, token]);

  const close = () => { if (session) storage.set(welcomedKey(slug, session.id), '1'); setOpen(false); };

  const join = async () => {
    if (!token) return;
    setBusy(true);
    try {
      const r = await saveConnectOptIn(slug, token, picked, vibe);
      setSession(r.session); setMatches(r.matches); setStep('done');
      if (session) storage.set(welcomedKey(slug, session.id), '1');
    } catch (e) { toast({ title: 'Could not save', body: (e as Error).message, tone: 'error' }); }
    finally { setBusy(false); }
  };

  const here = Object.values(counts).length ? Math.max(0, ...Object.values(counts)) : 0;
  const name = info?.cafe.name.replace(/\s*\(.*\)$/, '');

  return (
    <Sheet open={open} onClose={close} label="Welcome">
      <div className="p-6 md:p-8">
        <AnimatePresence mode="wait">
          {step === 'ask' && (
            <motion.div key="ask" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <div className="eyebrow">Welcome to {name}{session?.tableLabel ? ` · table ${session.tableLabel}` : ''}</div>
              <h2 className="mt-2 text-[28px] leading-tight">Open to meeting people who share your interests?</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-coffee">Totally optional. Pick a few interests and we’ll show you others here who like the same things — anonymously, until you both say hello.</p>
              <div className="mt-5 grid grid-cols-3 gap-2 text-[12px]">
                {[{ i: EyeOff, t: 'Anonymous alias' }, { i: MapPinOff, t: 'Table never shown' }, { i: LogOut, t: 'Leave anytime' }].map((x) => (
                  <div key={x.t} className="rounded-2xl bg-cream/70 px-3 py-3 text-center"><x.i className="mx-auto h-4 w-4 text-sage" /><div className="mt-1 font-semibold text-chocolate">{x.t}</div></div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button size="lg" onClick={() => setStep('pick')}><Users className="h-4 w-4" />Yes, show me</Button>
                <Button size="lg" variant="ghost" onClick={close}>Not now</Button>
              </div>
              {here > 0 && <p className="mt-3 text-[12.5px] text-coffee">Guests here right now are into things like {Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k.toLowerCase()).join(', ')}.</p>}
            </motion.div>
          )}
          {step === 'pick' && (
            <motion.div key="pick" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <div className="eyebrow">You’ll appear as {session?.alias}</div>
              <h2 className="mt-2 text-[26px] leading-tight">What are you into?</h2>
              <p className="mt-1 text-[13.5px] text-coffee">Pick up to 6. Numbers show how many people here share it.</p>
              <div className="mt-4"><InterestPicker value={picked} onChange={setPicked} counts={counts} /></div>
              <input maxLength={60} value={vibe} onChange={(e) => setVibe(e.target.value)} placeholder="Status line (optional) — e.g. Open to a chat" className="field mt-4" aria-label="Status line" />
              <div className="mt-6 flex flex-wrap gap-2">
                <Button size="lg" disabled={!picked.length} loading={busy} onClick={join}>Join & continue</Button>
                <Button size="lg" variant="ghost" onClick={() => setStep('ask')}>Back</Button>
              </div>
            </motion.div>
          )}
          {step === 'done' && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="py-4 text-center">
              <Sparkles className="mx-auto h-9 w-9 text-caramel" />
              <h2 className="mt-3 text-[26px] leading-tight">{matches > 0 ? `${matches} ${matches === 1 ? 'person here shares' : 'people here share'} your interests` : 'You’re in!'}</h2>
              <p className="mx-auto mt-2 max-w-sm text-[14px] text-coffee">{matches > 0 ? 'Send a friendly wave whenever you like — nothing happens unless they wave back.' : 'We’ll let you know when someone with shared interests arrives.'}</p>
              <div className="mt-6 flex justify-center gap-2">
                <Link to="/connect" onClick={() => setOpen(false)} className="inline-flex h-12 items-center rounded-full bg-espresso px-6 text-[14px] font-semibold text-warm">See who’s here</Link>
                <Button size="lg" variant="ghost" onClick={() => setOpen(false)}>Browse the menu first</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  );
}
