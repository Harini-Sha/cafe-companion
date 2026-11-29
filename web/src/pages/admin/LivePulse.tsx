import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import { Button, Skeleton } from '@/components/ui';
import { cx, sentimentWord, timeAgo } from '@/lib/format';
import type { Insight, TopicStat } from '@/lib/types';
import { useApp } from '@/state/app';
import { adminApi, useAdmin } from './AdminApp';
import { AiSummary, C, Card, InsightList, PageTitle } from './shared';

interface PulseData {
  overall: { score: number; count: number; great: number; okay: number; poor: number };
  topics: TopicStat[];
  insights: Insight[];
  comments: { id: string; topic: string; reaction: number; comment: string; createdAt: string }[];
  summary: { headline: string; summary: string; actions: string[]; source: string; generatedAt: string };
  status: { crowd: string; mood: string; waitMinutes: number; busyness: number; activeOrders: number; nowPlaying: string };
}

const tone = (s: number) => (s >= 70 ? C.sage : s >= 50 ? C.caramel : C.rose);

function Gauge({ value, size = 160, label }: { value: number; size?: number; label?: string }) {
  const r = size / 2 - 12, circ = Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size / 2 + 18 }}>
      <svg width={size} height={size / 2 + 12} viewBox={`0 0 ${size} ${size / 2 + 12}`}>
        <path d={`M12 ${size / 2} A ${r} ${r} 0 0 1 ${size - 12} ${size / 2}`} fill="none" stroke={C.cream} strokeWidth={12} strokeLinecap="round" />
        <motion.path d={`M12 ${size / 2} A ${r} ${r} 0 0 1 ${size - 12} ${size / 2}`} fill="none" stroke={tone(value)} strokeWidth={12} strokeLinecap="round"
          strokeDasharray={circ} initial={{ strokeDashoffset: circ }} animate={{ strokeDashoffset: circ * (1 - value / 100) }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center"><div className="font-display text-[30px] leading-none">{value}</div>{label && <div className="text-[11.5px] text-coffee">{label}</div>}</div>
    </div>
  );
}

export default function LivePulse() {
  const { pulseTick, auth } = useAdmin();
  const toast = useApp((s) => s.toast);
  const [d, setD] = useState<PulseData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback((refresh = false) => {
    setRefreshing(refresh);
    return adminApi<PulseData>(`/pulse${refresh ? '?refresh=1' : ''}`).then(setD).catch(() => undefined).finally(() => setRefreshing(false));
  }, []);
  useEffect(() => { void load(); }, [load, pulseTick]);
  useEffect(() => { const t = setInterval(() => load(), 30_000); return () => clearInterval(t); }, [load]);

  if (!d) return <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48" />)}</div>;

  return (
    <div>
      <PageTitle eyebrow="Live café pulse" title="Understand the room"
        action={auth?.staff.role === 'admin' && <Button size="sm" variant="soft" onClick={async () => { await adminApi('/demo/feedback-burst', { method: 'POST' }); toast({ title: 'Demo: injected 4 waiting-time reactions' }); void load(true); }}><Zap className="h-3.5 w-3.5" />Simulate a rush (demo)</Button>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <div className="flex flex-col items-center py-2">
            <Gauge value={d.overall.score} size={220} label={`${sentimentWord(d.overall.score)} · ${d.overall.count} voluntary responses`} />
            <div className="mt-5 flex gap-6 text-center">
              {[['😊', d.overall.great, 'Great'], ['😐', d.overall.okay, 'Okay'], ['😕', d.overall.poor, 'Needs work']].map(([e, n, l]) => (
                <div key={l as string}><div className="text-[22px]">{e}</div><div className="font-display text-[20px]">{n}</div><div className="text-[11.5px] text-coffee">{l}</div></div>
              ))}
            </div>
            <div className="mt-6 grid w-full grid-cols-3 gap-2 text-center text-[12px]">
              <Status label="Crowd" value={d.status.crowd} /><Status label="Queue" value={`${d.status.activeOrders} · ~${d.status.waitMinutes}m`} /><Status label="Music" value={d.status.nowPlaying.split('·')[0]} />
            </div>
          </div>
        </Card>
        <AiSummary summary={d.summary} loading={refreshing} onRefresh={() => load(true)} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {d.topics.map((t, i) => {
          const trend = t.recentScore != null && t.earlierScore != null ? t.recentScore - t.earlierScore : null;
          return (
            <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex flex-col items-center rounded-[22px] bg-white/80 p-4 shadow-soft">
              <div className="text-[13px] font-semibold">{t.label}</div>
              <Gauge value={t.count ? t.score : 0} size={120} />
              <div className={cx('mt-1 text-[12px] font-semibold', trend == null ? 'text-coffee/70' : trend >= 0 ? 'text-[#56604A]' : 'text-rose')}>
                {trend == null ? `${t.count} responses` : `${trend >= 0 ? '▲' : '▼'} ${Math.abs(trend)} vs earlier`}
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card eyebrow="Early warnings" title="Signals from the last hour"><InsightList insights={d.insights} /></Card>
        <Card eyebrow="Live feed" title="What guests are saying">
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {d.comments.map((c) => (
              <motion.li key={c.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex gap-3 rounded-2xl bg-cream/50 px-3.5 py-2.5">
                <span className="text-[18px]">{({ 3: '😊', 2: '😐', 1: '😕' } as Record<number, string>)[c.reaction]}</span>
                <div><p className="text-[13.5px]">{c.comment}</p><div className="text-[11.5px] capitalize text-coffee">{c.topic} · {timeAgo(c.createdAt)}</div></div>
              </motion.li>
            ))}
          </ul>
        </Card>
      </div>
      <p className="mt-6 text-center text-[12px] text-coffee/80">Based only on voluntary, aggregated guest feedback. No cameras, microphones or emotion detection.</p>
    </div>
  );
}

const Status = ({ label, value }: { label: string; value: string }) => <div className="rounded-2xl bg-cream/60 px-2 py-2.5"><div className="text-coffee">{label}</div><div className="truncate font-semibold text-chocolate">{value}</div></div>;
