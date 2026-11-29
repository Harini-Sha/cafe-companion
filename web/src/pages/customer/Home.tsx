import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Clock, Music2, Sparkles, Users, Wind, Search } from 'lucide-react';
import { StoryHero } from '@/components/home/StoryHero';
import { ItemArt } from '@/components/menu/ItemArt';
import { LinkButton, Reveal, SectionHeader, Skeleton } from '@/components/ui';
import { activeOrder, useApp } from '@/state/app';
import { api } from '@/lib/api';
import { cx, inr, minutesUntil, sentimentWord, STATUS_LABEL } from '@/lib/format';
import type { MenuItem } from '@/lib/types';

export default function Home() {
  const { info, status, menu, orders, slug, token, session } = useApp();
  const nav = useNavigate();
  const [interestCounts, setInterestCounts] = useState<Record<string, number> | null>(null);
  const [matches, setMatches] = useState<{ alias: string; shared: string[] }[]>([]);
  const [ask, setAsk] = useState('');

  useEffect(() => {
    if (!token) return;
    api<{ interestCounts: Record<string, number>; people: { alias: string; shared: string[] }[] }>(`/cafes/${slug}/connect`, { token }).then((r) => { setInterestCounts(r.interestCounts); setMatches(r.people.filter((p) => p.shared.length > 0)); }).catch(() => setInterestCounts({}));
  }, [slug, token, session?.discoverable]);

  if (!info) return null;
  const byId = (id: string) => menu?.items.find((m) => m.id === id);
  const featured = menu?.items.filter((m) => m.featured && m.available) ?? [];
  const trending = (menu?.trending.map(byId).filter(Boolean) ?? []) as MenuItem[];
  const recommended = (menu?.recommended.map(byId).filter(Boolean) ?? []) as MenuItem[];
  const live = activeOrder(orders);
  const topInterests = Object.entries(interestCounts ?? {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const open = (id: string) => nav(`/menu?item=${encodeURIComponent(id)}`);

  return (
    <div>
      <StoryHero />

      {/* Ask anything */}
      <Reveal className="mt-10">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[32px] bg-cream/70 p-6 md:flex-row md:items-center md:p-8">
          <div>
            <div className="eyebrow">Not sure what to order?</div>
            <h2 className="mt-1 text-[26px] font-extrabold leading-tight md:text-[32px]">Just describe it.</h2>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); nav(`/menu?ask=${encodeURIComponent(ask.trim() || '1')}`); }}
            className="flex w-full max-w-lg items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-lift">
            <Search className="h-4 w-4 shrink-0 text-caramel" />
            <input value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="“Something cold and not too sweet…”" className="min-w-0 flex-1 bg-transparent py-2 text-[14.5px] outline-none" aria-label="Ask the menu" />
            <button className="shrink-0 rounded-full bg-espresso px-5 py-2.5 text-[13px] font-semibold text-warm">Ask</button>
          </form>
        </div>
      </Reveal>

      {/* Live status strip */}
      <Reveal className="mt-8 md:mt-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatusTile icon={<Clock className="h-4 w-4" />} label="Estimated wait" value={status ? `~${status.waitMinutes} min` : '—'} hint={status ? `${status.activeOrders} orders in the queue` : ''} />
          <StatusTile icon={<Wind className="h-4 w-4" />} label="Atmosphere" value={status?.mood ?? '—'} hint={status?.crowd ?? ''} meter={status?.busyness} />
          <StatusTile icon={<Music2 className="h-4 w-4" />} label="Now playing" value={status?.nowPlaying.split('·')[0].trim() ?? '—'} hint={status?.nowPlaying.split('·')[1]?.trim() ?? ''} />
          <Link to="/pulse" className="block"><StatusTile icon={<Sparkles className="h-4 w-4" />} label="Café pulse" value={status ? sentimentWord(status.sentiment) : '—'} hint={status ? `${status.sentiment}/100 from guests · share yours →` : ''} /></Link>
        </div>
      </Reveal>

      {live && (
        <Reveal className="mt-6">
          <Link to={`/orders/${live.id}`} className="flex items-center gap-4 rounded-3xl bg-espresso p-5 text-warm shadow-lift">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-caramel font-display text-[20px] text-espresso">{live.code}</span>
            <div className="flex-1"><div className="text-[13px] text-latte">Your order</div><div className="text-[18px] font-semibold">{STATUS_LABEL[live.status]}{live.status !== 'ready' && ` · about ${minutesUntil(live.estimatedReadyAt)} min`}</div></div>
            <span className="hidden rounded-full bg-white/10 px-4 py-2 text-[13px] font-semibold sm:block">Make the wait better →</span>
          </Link>
        </Reveal>
      )}

      {/* Recommendations */}
      <section className="mt-14">
        <Reveal><SectionHeader eyebrow={`Today's ${menu?.daypart ?? ''} picks`} title="Recommended for right now" action={<Link to="/menu" className="text-[13.5px] font-semibold text-caramel">Full menu →</Link>} /></Reveal>
        <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:px-0">
          {!menu ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-64 w-56 shrink-0 md:w-auto" />) :
            recommended.map((m, i) => (
              <Reveal key={m.id} delay={i * 0.06} className="w-[62vw] max-w-[240px] shrink-0 snap-start md:w-auto md:max-w-none">
                <motion.button whileHover={{ y: -5, rotate: -0.4 }} onClick={() => open(m.id)} className="group w-full text-left">
                  <div className="aspect-[4/5] overflow-hidden rounded-[26px] shadow-soft transition-shadow group-hover:shadow-lift"><ItemArt item={m} rounded="rounded-[26px]" className="transition-transform duration-500 group-hover:scale-105" /></div>
                  <div className="mt-3 flex justify-between gap-2"><span className="text-[16px] font-display">{m.name}</span><span className="text-[14px] font-semibold text-chocolate">{inr(m.price)}</span></div>
                  <p className="mt-0.5 line-clamp-2 text-[13px] text-coffee">{m.tagline}</p>
                </motion.button>
              </Reveal>
            ))}
        </div>
      </section>

      {/* Featured editorial + trending */}
      <section className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-[1.4fr_1fr]">
        {featured[0] && (
          <Reveal>
            <button onClick={() => open(featured.find((f) => f.id.endsWith('spanish-latte'))?.id ?? featured[0].id)} className="group relative block w-full overflow-hidden rounded-[32px] bg-cream text-left shadow-soft">
              {(() => {
                const f = featured.find((x) => x.id.endsWith('spanish-latte')) ?? featured[0];
                return (
                  <div className="grid items-center sm:grid-cols-2">
                    <div className="aspect-square p-3"><ItemArt item={f} rounded="rounded-[26px]" className="transition-transform duration-700 group-hover:scale-105" /></div>
                    <div className="p-6 sm:pl-2">
                      <div className="eyebrow">House favourite</div>
                      <h3 className="mt-2 text-[30px] leading-tight">{f.name}</h3>
                      <p className="mt-3 text-[14.5px] leading-relaxed text-chocolate">{f.description}</p>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-caramel">Discover it <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span>
                    </div>
                  </div>
                );
              })()}
            </button>
          </Reveal>
        )}
        <Reveal delay={0.08}>
          <div className="rounded-[32px] bg-white/70 p-6 shadow-soft">
            <div className="eyebrow">Trending now</div>
            <h3 className="mt-1 text-[22px]">What the room is ordering</h3>
            <ol className="mt-4 space-y-1">
              {trending.map((m, i) => (
                <li key={m.id}>
                  <button onClick={() => open(m.id)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-cream/70">
                    <span className="w-5 font-display text-[18px] text-caramel">{i + 1}</span>
                    <div className="h-11 w-11 shrink-0"><ItemArt item={m} rounded="rounded-xl" /></div>
                    <div className="min-w-0 flex-1"><div className="truncate text-[14.5px] font-semibold">{m.name}</div><div className="text-[12px] text-coffee">{m.orderedRecently} ordered recently</div></div>
                    <span className="text-[13px] font-semibold text-chocolate">{inr(m.price)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </section>

      {/* People with shared interests */}
      <Reveal className="mt-14">
        <div className="relative overflow-hidden rounded-[32px] bg-espresso p-7 text-warm md:p-10">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-caramel/25 blur-3xl" />
          <div className="relative grid grid-cols-1 gap-6 md:grid-cols-[1.2fr_1fr] md:items-center">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-latte">Connect · always optional</div>
              {session?.discoverable ? (
                <>
                  <h3 className="mt-2 text-[28px] leading-tight md:text-[34px]">{matches.length ? `${matches.length} ${matches.length === 1 ? 'person here shares' : 'people here share'} your interests.` : 'You’re discoverable.'}</h3>
                  <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-latte">
                    {matches.length
                      ? `Like ${matches.slice(0, 2).map((m) => `${m.alias} (${m.shared.join(' & ').toLowerCase()})`).join(' and ')}. Send a wave when you’re ready — nothing happens unless they wave back.`
                      : 'We’ll let you know when someone with shared interests arrives.'}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-1.5">{session.interests.map((i) => <span key={i} className="rounded-full bg-white/10 px-3 py-1 text-[12.5px] text-cream">You · {i}</span>)}</div>
                  <LinkButton to="/connect" variant="secondary" className="mt-6">See who’s here <Users className="h-4 w-4" /></LinkButton>
                </>
              ) : (
                <>
                  <h3 className="mt-2 text-[28px] leading-tight md:text-[34px]">Discover people, not just coffee.</h3>
                  <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-latte">{status?.guestsDiscovering ?? 0} guests here have opted in to meet others who share their interests. Anonymous until you both say hello — no tables, no names, no pressure.</p>
                  <LinkButton to="/connect" variant="secondary" className="mt-6">Pick your interests <Users className="h-4 w-4" /></LinkButton>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {interestCounts == null ? <Skeleton className="h-24 w-full bg-white/10" /> : topInterests.length ? topInterests.map(([name, n], i) => (
                <motion.span key={name} initial={{ opacity: 0, scale: 0.8 }} whileInView={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.06 }} viewport={{ once: true }}
                  className={cx('rounded-full px-4 py-2 text-[14px] font-medium', i === 0 ? 'bg-caramel text-espresso' : 'bg-white/10 text-cream')}>
                  {name} <span className="opacity-60">· {n}</span>
                </motion.span>
              )) : <span className="text-latte">Be the first to share your interests today.</span>}
            </div>
          </div>
        </div>
      </Reveal>

      {/* Happenings */}
      {info.cafe.events.length > 0 && (
        <section className="mt-14">
          <Reveal><SectionHeader eyebrow="In the café today" title="What's happening" /></Reveal>
          <div className="grid gap-3 md:grid-cols-3">
            {info.cafe.events.map((e, i) => (
              <Reveal key={e.id} delay={i * 0.06}>
                <div className="h-full rounded-3xl bg-cream/70 p-5"><div className="text-[12px] font-semibold text-caramel">{e.time}</div><div className="mt-1 font-display text-[19px]">{e.title}</div><p className="mt-1 text-[13.5px] text-coffee">{e.blurb}</p></div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <footer className="mt-16 flex flex-col items-center gap-1 pb-6 text-center text-[12.5px] text-coffee/70">
        <span>{info.cafe.name} · {info.cafe.openHours}</span>
        <span>Café Companion{info.aiMode === 'demo' ? ' · demo mode (sample data)' : ''} · <Link to="/cafes" className="underline-offset-2 hover:underline">Other cafés</Link> · <Link to="/admin" className="underline-offset-2 hover:underline">Staff login</Link></span>
      </footer>
    </div>
  );
}

function StatusTile({ icon, label, value, hint, meter }: { icon: React.ReactNode; label: string; value: string; hint: string; meter?: number }) {
  return (
    <div className="h-full rounded-3xl bg-white/70 p-4 shadow-soft transition hover:shadow-lift">
      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-coffee"><span className="text-caramel">{icon}</span>{label}</div>
      <div className="mt-2 truncate font-display text-[20px] text-espresso">{value}</div>
      {meter != null && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream"><motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(8, meter)}%` }} className="h-full rounded-full bg-caramel" /></div>}
      <div className="mt-1 truncate text-[12px] text-coffee/80">{hint}</div>
    </div>
  );
}
