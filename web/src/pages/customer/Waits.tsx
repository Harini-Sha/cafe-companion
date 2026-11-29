import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Brain, CalendarHeart, MessageCircleHeart, Shuffle, Users, Coffee, Check, X } from 'lucide-react';
import { Button, LinkButton, Reveal, SectionHeader } from '@/components/ui';
import { OrderTimeline } from '@/components/OrderTimeline';
import { ItemArt } from '@/components/menu/ItemArt';
import { activeOrder, useApp } from '@/state/app';
import { cx, inr, STATUS_LABEL } from '@/lib/format';
import { useCountdown } from './Tracking';

const QUIZ = [
  { q: 'Where did coffee most likely originate?', a: ['Brazil', 'Ethiopia', 'Italy', 'India'], correct: 1, why: 'Legend says an Ethiopian goat herder noticed his goats dancing after eating coffee cherries.' },
  { q: 'What does “crema” mean on an espresso?', a: ['Added cream', 'A sugar glaze', 'Golden foam from pressure', 'Milk foam'], correct: 2, why: 'Crema is the natural foam formed when hot water is forced through coffee at high pressure.' },
  { q: 'Which drink has the least milk?', a: ['Latte', 'Flat white', 'Cortado', 'Cappuccino'], correct: 2, why: 'A cortado is roughly equal parts espresso and milk, served small.' },
  { q: 'Cold brew is steeped for about…', a: ['5 minutes', '1 hour', '18 hours', '3 days'], correct: 2, why: 'Ours steeps 18 hours — slow and cold, which keeps it smooth and low in acidity.' },
  { q: 'Coffee beans are actually…', a: ['Nuts', 'Seeds of a fruit', 'Legumes', 'Roots'], correct: 1, why: 'They are the seeds inside a cherry-like fruit that grows on coffee shrubs.' },
  { q: 'India’s famous coffee region Chikmagalur is in…', a: ['Kerala', 'Karnataka', 'Assam', 'Goa'], correct: 1, why: 'Coffee was first planted in India in the Baba Budan hills of Chikmagalur, Karnataka.' },
];

const STARTERS = [
  'What’s the best thing you’ve read, watched or listened to this month?',
  'If you could open a tiny café anywhere in the world, where would it be?',
  'What’s a skill you picked up recently?',
  'What brought you here today — work, a break, or just the coffee?',
  'Window seat or corner seat — and why?',
  'What’s one place in this city everyone should visit?',
  'What are you working on that you’re excited about?',
];

export default function Waits() {
  const { orders, info, menu, status, session } = useApp();
  const live = activeOrder(orders);
  const mins = useCountdown(live?.estimatedReadyAt);
  const time = live && live.status !== 'ready' ? mins : status?.waitMinutes ?? 8;
  const [starter, setStarter] = useState(0);

  const suggestion = useMemo(() => {
    if (live?.status === 'ready') return { title: 'Your order is ready!', body: 'Grab it from the counter. Come back any time for a quiz or to see who’s around.' };
    if (time <= 3) return { title: `About ${time} minute${time === 1 ? '' : 's'} — just enough for a quick quiz.`, body: 'Three questions, no pressure. You might learn something to impress the barista.' };
    if (time <= 9) return { title: `You have about ${time} minutes.`, body: 'Try the coffee quiz, peek at what’s happening today, or discover today’s recommendations.' };
    return { title: `You have about ${time} minutes.`, body: `Discover someone who enjoys ${session?.interests[0]?.toLowerCase() ?? 'photography'} or explore today’s coffee recommendations.` };
  }, [time, live?.status, session?.interests]);

  const quickPicks = (menu?.items.filter((m) => m.available && m.prepMinutes <= 3) ?? []).slice(0, 3);

  return (
    <div className="pt-6 md:pt-10">
      <div className="eyebrow">Better waits</div>
      <h1 className="mt-2 max-w-2xl text-[34px] leading-tight md:text-[46px]">{suggestion.title}</h1>
      <p className="mt-3 max-w-xl text-[15px] text-coffee">{suggestion.body}</p>

      {live ? (
        <Reveal className="mt-6">
          <Link to={`/orders/${live.id}`} className="block rounded-[28px] bg-white/80 p-5 shadow-soft">
            <div className="mb-4 flex items-center justify-between"><span className="font-display text-[18px]">Order {live.code} · {STATUS_LABEL[live.status]}</span><span className="text-[13px] font-semibold text-caramel">Details →</span></div>
            <OrderTimeline order={live} compact />
          </Link>
        </Reveal>
      ) : (
        <Reveal className="mt-6"><div className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] bg-cream/70 p-5"><span className="text-[14px] text-chocolate">No order in progress. Waiting for a friend? Everything here still works.</span><LinkButton to="/menu" size="sm">Order something</LinkButton></div></Reveal>
      )}

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-[1.2fr_1fr]">
        <Reveal><Quiz /></Reveal>
        <div className="space-y-6">
          <Reveal delay={0.05}>
            <div className="rounded-[28px] bg-white/75 p-6 shadow-soft">
              <div className="flex items-center justify-between"><div className="eyebrow flex items-center gap-1.5"><MessageCircleHeart className="h-4 w-4" />Conversation starter</div>
                <button onClick={() => setStarter((s) => (s + 1) % STARTERS.length)} className="grid h-9 w-9 place-items-center rounded-full bg-cream hover:bg-latte/50" aria-label="Another starter"><Shuffle className="h-4 w-4" /></button></div>
              <AnimatePresence mode="wait">
                <motion.p key={starter} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mt-3 min-h-[56px] font-display text-[20px] leading-snug">“{STARTERS[starter]}”</motion.p>
              </AnimatePresence>
              <p className="mt-2 text-[12.5px] text-coffee">For your table, a friend — or someone you meet through Connect.</p>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <Link to="/connect" className="group block rounded-[28px] bg-espresso p-6 text-warm">
              <Users className="h-6 w-6 text-caramel" />
              <div className="mt-3 font-display text-[21px]">{status?.guestsDiscovering ?? 0} people here are open to meeting</div>
              <p className="mt-1 text-[13.5px] text-latte">Find shared interests anonymously. Only connect if you both want to.</p>
              <span className="mt-3 inline-block text-[13.5px] font-semibold text-caramel transition-transform group-hover:translate-x-1">Discover →</span>
            </Link>
          </Reveal>
        </div>
      </div>

      {info && info.cafe.events.length > 0 && (
        <section className="mt-12">
          <SectionHeader eyebrow="Happening now" title="Around the café" />
          <div className="grid gap-3 md:grid-cols-3">
            {info.cafe.events.map((e, i) => (
              <Reveal key={e.id} delay={i * 0.05}><div className="h-full rounded-3xl bg-cream/70 p-5"><CalendarHeart className="h-5 w-5 text-caramel" /><div className="mt-2 font-display text-[18px]">{e.title}</div><div className="text-[12px] font-semibold text-caramel">{e.time}</div><p className="mt-1 text-[13.5px] text-coffee">{e.blurb}</p></div></Reveal>
            ))}
          </div>
        </section>
      )}

      {quickPicks.length > 0 && (
        <section className="mt-12">
          <SectionHeader eyebrow="Quick to make" title="Something to add while you wait" />
          <div className="grid gap-3 sm:grid-cols-3">
            {quickPicks.map((m) => (
              <Link key={m.id} to={`/menu?item=${m.id}`} className="flex items-center gap-3 rounded-3xl bg-white/75 p-3 shadow-soft transition hover:shadow-lift">
                <div className="h-16 w-16 shrink-0"><ItemArt item={m} rounded="rounded-2xl" /></div>
                <div><div className="font-semibold">{m.name}</div><div className="text-[12.5px] text-coffee">{inr(m.price)} · {m.prepMinutes} min</div></div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Quiz() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const done = i >= QUIZ.length;
  const q = QUIZ[i];
  const choose = (k: number) => { if (picked != null) return; setPicked(k); if (k === q.correct) setScore((s) => s + 1); };
  return (
    <div className="relative h-full overflow-hidden rounded-[28px] bg-cream/80 p-6 md:p-7">
      <div className="flex items-center justify-between"><div className="eyebrow flex items-center gap-1.5"><Brain className="h-4 w-4" />Coffee quiz</div><span className="text-[12px] font-semibold text-coffee">{done ? 'Done' : `${i + 1} / ${QUIZ.length}`}</span></div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-latte/40"><motion.div className="h-full bg-caramel" animate={{ width: `${(Math.min(i, QUIZ.length) / QUIZ.length) * 100}%` }} /></div>
      <AnimatePresence mode="wait">
        {done ? (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="py-8 text-center">
            <Coffee className="mx-auto h-10 w-10 text-caramel" />
            <div className="mt-3 font-display text-[30px]">{score} / {QUIZ.length}</div>
            <p className="mt-1 text-[14px] text-coffee">{score >= 5 ? 'Certified coffee nerd. The barista would be proud.' : score >= 3 ? 'Nicely done — you know your beans.' : 'Every expert started somewhere. Ask the menu guide anything!'}</p>
            <Button className="mt-5" variant="secondary" onClick={() => { setI(0); setPicked(null); setScore(0); }}>Play again</Button>
          </motion.div>
        ) : (
          <motion.div key={i} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <h3 className="mt-5 text-[22px] leading-snug">{q.q}</h3>
            <div className="mt-4 grid gap-2">
              {q.a.map((a, k) => {
                const state = picked == null ? 'idle' : k === q.correct ? 'right' : k === picked ? 'wrong' : 'dim';
                return (
                  <motion.button key={a} whileTap={{ scale: 0.98 }} onClick={() => choose(k)} disabled={picked != null}
                    className={cx('flex items-center justify-between rounded-2xl px-4 py-3 text-left text-[14.5px] font-medium transition',
                      state === 'idle' && 'bg-white hover:bg-warm', state === 'right' && 'bg-sage text-white', state === 'wrong' && 'bg-rose/15 text-rose', state === 'dim' && 'bg-white/60 text-coffee/60')}>
                    {a}{state === 'right' && <Check className="h-4 w-4" />}{state === 'wrong' && <X className="h-4 w-4" />}
                  </motion.button>
                );
              })}
            </div>
            {picked != null && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex items-end justify-between gap-4">
                <p className="text-[13.5px] leading-relaxed text-chocolate">{q.why}</p>
                <Button size="sm" onClick={() => { setI((n) => n + 1); setPicked(null); }}>{i === QUIZ.length - 1 ? 'Finish' : 'Next'}</Button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
