import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HeartHandshake, ShieldCheck } from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';
import { useApp } from '@/state/app';
import { api } from '@/lib/api';
import { cx, sentimentWord } from '@/lib/format';
import type { FeedbackTopic, TopicStat } from '@/lib/types';

const REACTIONS = [
  { v: 3, emoji: '😊', label: 'Great' },
  { v: 2, emoji: '😐', label: 'Okay' },
  { v: 1, emoji: '😕', label: 'Needs improvement' },
] as const;

export default function Pulse() {
  const { info, slug, token, toast } = useApp();
  const [answers, setAnswers] = useState<Partial<Record<FeedbackTopic, 1 | 2 | 3>>>({});
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [room, setRoom] = useState<{ overall: { score: number; count: number }; topics: TopicStat[] } | null>(null);

  const loadRoom = () => api<{ overall: { score: number; count: number }; topics: TopicStat[] }>(`/cafes/${slug}/pulse`).then(setRoom).catch(() => undefined);
  useEffect(() => { void loadRoom(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [slug]);

  const submit = async () => {
    const responses = Object.entries(answers).map(([topic, reaction]) => ({ topic, reaction }));
    if (!responses.length) return;
    setBusy(true);
    try {
      await api(`/cafes/${slug}/feedback`, { token, body: { responses, comment: comment.trim() || undefined } });
      setSent(true); setAnswers({}); setComment('');
      void loadRoom();
    } catch (e) { toast({ title: 'Could not send feedback', body: (e as Error).message, tone: 'error' }); }
    finally { setBusy(false); }
  };

  if (!info) return null;
  return (
    <div className="grid grid-cols-1 gap-8 pt-6 md:grid-cols-[1.2fr_1fr] md:pt-10">
      <div>
        <div className="eyebrow">Café pulse</div>
        <h1 className="mt-2 text-[34px] leading-tight md:text-[44px]">How does the room feel?</h1>
        <p className="mt-3 max-w-lg text-[15px] text-coffee">Tap a reaction for anything you’d like — skip the rest. It’s voluntary, anonymous and only ever shown to the team as a summary.</p>

        <AnimatePresence mode="wait">
          {sent ? (
            <motion.div key="thanks" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="mt-8 rounded-[28px] bg-sage/15 p-8 text-center">
              <HeartHandshake className="mx-auto h-10 w-10 text-sage" />
              <h2 className="mt-3 text-[26px]">Thank you — the team will see it</h2>
              <p className="mt-2 text-[14px] text-coffee">Your reactions are now part of today’s café pulse.</p>
              <Button variant="soft" className="mt-5" onClick={() => setSent(false)}>Share something else</Button>
            </motion.div>
          ) : (
            <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 space-y-3">
              {info.topics.map((t, i) => (
                <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex flex-col gap-3 rounded-3xl bg-white/75 p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-[15px] font-semibold text-chocolate">{t.question}</div>
                  <div className="flex gap-2" role="radiogroup" aria-label={t.question}>
                    {REACTIONS.map((r) => {
                      const active = answers[t.id] === r.v;
                      return (
                        <motion.button key={r.v} role="radio" aria-checked={active} aria-label={r.label} whileTap={{ scale: 0.9 }} whileHover={{ y: -2 }}
                          onClick={() => setAnswers((a) => ({ ...a, [t.id]: active ? undefined : r.v }))}
                          className={cx('flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-medium transition', active ? 'bg-espresso text-warm' : 'bg-cream text-chocolate hover:bg-latte/50')}>
                          <motion.span animate={active ? { scale: [1, 1.35, 1] } : {}} className="text-[18px] leading-none">{r.emoji}</motion.span>
                          <span className={cx(r.v === 1 && 'hidden sm:inline')}>{r.v === 1 ? 'Needs work' : r.label}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              ))}
              <textarea rows={2} maxLength={280} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Anything else? (optional)" className="field resize-none" aria-label="Optional comment" />
              <div className="flex flex-wrap items-center gap-3">
                <Button size="lg" loading={busy} disabled={!Object.values(answers).some(Boolean)} onClick={submit}>Send feedback</Button>
                <span className="flex items-center gap-1.5 text-[12.5px] text-coffee"><ShieldCheck className="h-4 w-4 text-sage" />No cameras, microphones or tracking — only what you choose to share.</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <aside className="md:sticky md:top-24 md:self-start">
        <div className="rounded-[28px] bg-espresso p-6 text-warm">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-latte">The room today</div>
          {!room ? <Skeleton className="mt-4 h-40 bg-white/10" /> : (
            <>
              <div className="mt-3 flex items-end gap-3"><span className="font-display text-[52px] leading-none">{room.overall.score}</span><span className="pb-1.5 text-[14px] text-latte">/100 · {sentimentWord(room.overall.score)} · {room.overall.count} responses</span></div>
              <div className="mt-6 space-y-3.5">
                {room.topics.filter((t) => t.count).map((t) => (
                  <div key={t.id}>
                    <div className="mb-1 flex justify-between text-[13px]"><span>{t.label}</span><span className="text-latte">{t.score}</span></div>
                    <div className="flex h-2 overflow-hidden rounded-full bg-white/10">
                      <motion.span initial={{ width: 0 }} animate={{ width: `${(t.great / t.count) * 100}%` }} className="bg-caramel" />
                      <motion.span initial={{ width: 0 }} animate={{ width: `${(t.okay / t.count) * 100}%` }} className="bg-latte/60" />
                      <motion.span initial={{ width: 0 }} animate={{ width: `${(t.poor / t.count) * 100}%` }} className="bg-white/25" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex gap-4 text-[11.5px] text-latte"><span>● Great</span><span className="opacity-80">● Okay</span><span className="opacity-60">● Needs work</span></div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
