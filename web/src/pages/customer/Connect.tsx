import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EyeOff, Hand, LogOut, MapPinOff, Shuffle, Sparkles, UserX, Check, X, Pencil, MessageCircle } from 'lucide-react';
import { Button, Chip, EmptyState, Skeleton, Badge } from '@/components/ui';
import { useApp } from '@/state/app';
import { api } from '@/lib/api';
import { cx } from '@/lib/format';
import type { Profile, SelfSession } from '@/lib/types';

const ICON: Record<string, string> = { Technology: '💻', Startups: '🚀', Books: '📚', Art: '🎨', Photography: '📷', Music: '🎧', Gaming: '🎮', Travel: '🧭', Entrepreneurship: '💡', Design: '✏️', Coffee: '☕', Writing: '✍️' };
const STARTER: Record<string, string> = {
  Technology: 'What’s a piece of tech you couldn’t live without?', Startups: 'What problem would you build a startup around?', Books: 'What are you reading right now?',
  Art: 'Which artist has inspired you lately?', Photography: 'What do you like to photograph most?', Music: 'What’s on repeat for you this week?', Gaming: 'What are you playing at the moment?',
  Travel: 'Where’s the last place that surprised you?', Entrepreneurship: 'What’s the best business advice you’ve received?', Design: 'What’s a beautifully designed thing you use every day?',
  Coffee: 'How do you take your coffee — and why?', Writing: 'What do you like to write about?',
};

const avatarHue = (s: string) => [...s].reduce((h, c) => h + c.charCodeAt(0), 0) % 4;
const AV = ['bg-caramel', 'bg-sage', 'bg-coffee', 'bg-latte'];

export default function Connect() {
  const { slug, token, info, setSession, toast, connectPing } = useApp();
  const [data, setData] = useState<{ me: SelfSession; people: Profile[]; interestCounts: Record<string, number> } | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [vibe, setVibe] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    const r = await api<{ me: SelfSession; people: Profile[]; interestCounts: Record<string, number> }>(`/cafes/${slug}/connect`, { token });
    setData(r); setSession(r.me);
  }, [slug, token, setSession]);

  useEffect(() => { void load(); const t = setInterval(load, 20_000); return () => clearInterval(t); }, [load, connectPing]);
  useEffect(() => { if (data && !editing) { setPicked(data.me.interests); setVibe(data.me.vibe ?? ''); } }, [data, editing]);

  const saveProfile = async (discoverable: boolean) => {
    setBusy('profile');
    try {
      const r = await api<{ session: SelfSession }>(`/cafes/${slug}/connect/profile`, { method: 'PUT', token, body: { discoverable, interests: picked, vibe: vibe.trim() || undefined } });
      setSession(r.session); setEditing(false); await load();
      toast(discoverable ? { title: 'You’re discoverable', body: 'Only your alias and interests are visible. Leave any time.', tone: 'success' } : { title: 'You’ve left discovery', body: 'You’re invisible again and pending waves were withdrawn.' });
    } catch (e) { toast({ title: 'Could not update', body: (e as Error).message, tone: 'error' }); } finally { setBusy(null); }
  };

  const shuffle = async () => {
    const r = await api<{ session: SelfSession }>(`/cafes/${slug}/connect/shuffle-alias`, { method: 'POST', token });
    setSession(r.session); setData((d) => (d ? { ...d, me: r.session } : d));
  };

  const act = async (key: string, path: string, body?: unknown) => {
    setBusy(key);
    try { await api(`/cafes/${slug}/connect/${path}`, { method: 'POST', token, body }); await load(); }
    catch (e) { toast({ title: 'Something went wrong', body: (e as Error).message, tone: 'error' }); }
    finally { setBusy(null); }
  };

  if (!data || !info) return <div className="space-y-4 pt-10"><Skeleton className="h-12 w-2/3" /><Skeleton className="h-64" /></div>;
  const me = data.me;
  const incoming = data.people.filter((p) => p.connection?.direction === 'incoming' && p.connection.status === 'pending');
  const connected = data.people.filter((p) => p.connection?.status === 'accepted');
  const others = data.people.filter((p) => !incoming.includes(p) && !connected.includes(p));

  // ── Onboarding / edit ───────────────────────────────────────────────────
  if (!me.discoverable || editing) {
    return (
      <div className="mx-auto max-w-3xl pt-6 md:pt-10">
        <div className="eyebrow">Connect · optional</div>
        <h1 className="mt-2 text-[34px] leading-tight md:text-[46px]">Discover people, not just coffee.</h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-coffee">Pick a few interests and we’ll show you others here who share them. You stay anonymous — a friendly coffee alias — until you both decide to say hello.</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[{ i: EyeOff, t: 'Anonymous', b: 'Others see your alias and interests. Never your name.' }, { i: MapPinOff, t: 'No location', b: 'We never show your table or where you’re sitting.' }, { i: LogOut, t: 'Leave anytime', b: 'One tap makes you invisible and withdraws waves.' }].map((x) => (
            <div key={x.t} className="rounded-3xl bg-cream/70 p-4"><x.i className="h-5 w-5 text-sage" /><div className="mt-2 font-semibold">{x.t}</div><div className="text-[13px] text-coffee">{x.b}</div></div>
          ))}
        </div>

        <div className="mt-8 rounded-[28px] bg-white/80 p-6 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className={cx('grid h-12 w-12 place-items-center rounded-2xl font-display text-[20px] text-white', AV[avatarHue(me.alias)])}>{me.alias[0]}</span>
              <div><div className="text-[12px] text-coffee">Others will see you as</div><div className="font-display text-[20px]">{me.alias}</div></div>
            </div>
            <Button variant="soft" size="sm" onClick={shuffle}><Shuffle className="h-3.5 w-3.5" />New alias</Button>
          </div>
          <div className="mt-6 text-[13px] font-semibold text-chocolate">Your interests <span className="font-normal text-coffee">· pick up to 6</span></div>
          <div className="mt-3 flex flex-wrap gap-2">
            {info.interests.map((i) => (
              <Chip key={i} active={picked.includes(i)} onClick={() => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : p.length >= 6 ? p : [...p, i]))}>
                <span>{ICON[i]}</span>{i}{(data.interestCounts[i] ?? 0) > 0 && <span className={cx('text-[11px]', picked.includes(i) ? 'text-latte' : 'text-coffee/60')}>{data.interestCounts[i]} here</span>}
              </Chip>
            ))}
          </div>
          <label htmlFor="vibe" className="mt-6 block text-[13px] font-semibold text-chocolate">Status line <span className="font-normal text-coffee">· optional</span></label>
          <input id="vibe" maxLength={60} value={vibe} onChange={(e) => setVibe(e.target.value)} placeholder="e.g. Open to a chat · Working on a side project" className="field mt-2" />
          <div className="mt-6 flex flex-wrap gap-2">
            <Button size="lg" disabled={!picked.length} loading={busy === 'profile'} onClick={() => saveProfile(true)}>{editing ? 'Save changes' : 'Join discovery'}</Button>
            {editing && <Button size="lg" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
          </div>
          <p className="mt-3 text-[12px] text-coffee">No messages are ever sent automatically. A “wave” is just a friendly signal; nothing happens unless they wave back.</p>
        </div>
      </div>
    );
  }

  // ── Discovering ─────────────────────────────────────────────────────────
  return (
    <div className="pt-6 md:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Connect</div>
          <h1 className="mt-2 text-[32px] leading-tight md:text-[42px]">People here who share your interests</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-coffee">
            You appear as <b className="text-espresso">{me.alias}</b> · {me.interests.map((i) => <Badge key={i}>{ICON[i]} {i}</Badge>)}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="soft" size="sm" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" />Edit</Button>
          <Button variant="danger" size="sm" loading={busy === 'profile'} onClick={() => saveProfile(false)}><UserX className="h-3.5 w-3.5" />Leave discovery</Button>
        </div>
      </div>

      <AnimatePresence>
        {incoming.length > 0 && (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-8">
            <h2 className="mb-3 text-[20px]">Waves for you 👋</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {incoming.map((p) => (
                <motion.div key={p.id} layout className="rounded-[28px] bg-espresso p-5 text-warm shadow-lift">
                  <div className="flex items-center gap-3">
                    <span className={cx('grid h-12 w-12 place-items-center rounded-2xl font-display text-[20px] text-white', AV[avatarHue(p.alias)])}>{p.alias[0]}</span>
                    <div><div className="font-display text-[19px]">{p.alias}</div><div className="text-[13px] text-latte">You both like {p.shared.join(' & ').toLowerCase() || 'good coffee'}</div></div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button variant="secondary" size="sm" loading={busy === p.id + 'a'} onClick={() => act(p.id + 'a', `requests/${p.connection!.id}/respond`, { accept: true })}><Check className="h-4 w-4" />Wave back</Button>
                    <Button variant="ghost" size="sm" className="text-latte hover:bg-white/10" loading={busy === p.id + 'd'} onClick={() => act(p.id + 'd', `requests/${p.connection!.id}/respond`, { accept: false })}><X className="h-4 w-4" />Not now</Button>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {connected.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-[20px]">You’re connected</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {connected.map((p) => (
              <div key={p.id} className="rounded-[28px] bg-sage/15 p-5">
                <div className="flex items-center gap-3">
                  <span className={cx('grid h-12 w-12 place-items-center rounded-2xl font-display text-[20px] text-white', AV[avatarHue(p.alias)])}>{p.alias[0]}</span>
                  <div className="flex-1"><div className="font-display text-[19px]">{p.alias}</div><div className="text-[13px] text-[#56604A]">Say hi at the Community Bar — a neutral meeting spot.</div></div>
                </div>
                {p.shared[0] && <p className="mt-3 flex gap-2 rounded-2xl bg-white/70 p-3 text-[13.5px] text-chocolate"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />Icebreaker: “{STARTER[p.shared[0]]}”</p>}
                <button onClick={() => act(p.id + 'x', `requests/${p.connection!.id}/cancel`)} className="mt-3 text-[12.5px] font-semibold text-coffee hover:text-rose">Disconnect</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        {others.length === 0 ? (
          <EmptyState icon={<Sparkles className="h-8 w-8" />} title="It’s quiet right now" body="No one else is discovering at the moment. Stay a while — we’ll let you know if someone with shared interests joins." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((p, idx) => {
              const pending = p.connection?.status === 'pending' && p.connection.direction === 'outgoing';
              const declined = p.connection?.status === 'declined';
              return (
                <motion.div key={p.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }} className="flex flex-col rounded-[28px] bg-white/80 p-5 shadow-soft">
                  <div className="flex items-center gap-3">
                    <span className={cx('grid h-12 w-12 place-items-center rounded-2xl font-display text-[20px] text-white', AV[avatarHue(p.alias)])}>{p.alias[0]}</span>
                    <div className="min-w-0"><div className="truncate font-display text-[18px]">{p.alias}</div>{p.vibe && <div className="truncate text-[12.5px] text-coffee">{p.vibe}</div>}</div>
                  </div>
                  {p.shared.length > 0 ? (
                    <p className="mt-4 text-[14px] text-chocolate">You and {p.alias} are both into <b>{p.shared.join(' and ').toLowerCase()}</b>.</p>
                  ) : <p className="mt-4 text-[14px] text-coffee">Different interests — could be a fun conversation.</p>}
                  <div className="mt-3 flex flex-wrap gap-1.5">{p.interests.map((i) => <Badge key={i} tone={p.shared.includes(i) ? 'caramel' : 'cream'}>{ICON[i]} {i}</Badge>)}</div>
                  <div className="mt-auto pt-5">
                    {declined ? <div className="text-[12.5px] text-coffee">Not this time — no worries.</div> : pending ? (
                      <div className="flex items-center justify-between"><span className="inline-flex items-center gap-2 text-[13px] font-semibold text-caramel"><motion.span animate={{ rotate: [0, 18, -10, 18, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>👋</motion.span>Waved — waiting</span>
                        <button onClick={() => act(p.id + 'c', `requests/${p.connection!.id}/cancel`)} className="text-[12.5px] text-coffee hover:text-rose">Undo</button></div>
                    ) : (
                      <Button size="sm" variant="soft" loading={busy === p.id} onClick={() => act(p.id, 'requests', { profileId: p.id })}><Hand className="h-4 w-4" />Send a wave</Button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
      <p className="mt-8 text-center text-[12.5px] text-coffee/80">Visible to others: your alias, interests and status line. Never your name, table or location.</p>
    </div>
  );
}
