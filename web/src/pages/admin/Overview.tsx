import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Skeleton } from '@/components/ui';
import { inr, sentimentWord } from '@/lib/format';
import type { Insight, TopicStat } from '@/lib/types';
import { adminApi, useAdmin } from './AdminApp';
import { AiSummary, C, Card, InsightList, Kpi, PageTitle, tooltipStyle } from './shared';

export interface OverviewData {
  kpis: { orders: number; revenue: number; avgOrderValue: number; avgWait: number; satisfaction: number; feedbackCount: number; activeOrders: number; delayed: number };
  hours: { hour: number; label: string; orders: number; revenue: number; avgWait: number | null }[];
  peakHour: string | null;
  popular: { id: string; name: string; qty: number; revenue: number }[];
  mostAsked: { id: string; name: string; questions: number }[];
  interests: { name: string; count: number }[];
  status: { crowd: string; mood: string; waitMinutes: number; busyness: number };
  pulse: { overall: { score: number; count: number }; topics: TopicStat[]; insights: Insight[] };
}
type Summary = { headline: string; summary: string; actions: string[]; source: string; generatedAt: string };

export default function Overview() {
  const { auth, orders, pulseTick } = useAdmin();
  const [data, setData] = useState<OverviewData | null>(null);
  const [summary, setSummary] = useState<Summary>();
  const [loadingAi, setLoadingAi] = useState(false);

  const load = useCallback(() => adminApi<OverviewData>('/overview').then(setData).catch(() => undefined), []);
  const loadSummary = useCallback((refresh = false) => {
    setLoadingAi(true);
    adminApi<{ summary: Summary }>(`/pulse${refresh ? '?refresh=1' : ''}`).then((r) => setSummary(r.summary)).catch(() => undefined).finally(() => setLoadingAi(false));
  }, []);
  useEffect(() => { void load(); }, [load, orders.length, pulseTick]);
  useEffect(() => { loadSummary(); }, [loadSummary]);

  if (!data) return <div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>;
  const k = data.kpis;
  const maxPop = Math.max(1, ...data.popular.map((p) => p.qty));

  return (
    <div>
      <PageTitle eyebrow={`${auth?.cafe.name} · today`} title={`Good to see you, ${auth?.staff.name.split(' ')[0]}`}
        action={<div className="flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-[13px] shadow-soft"><span className="h-2 w-2 animate-pulse rounded-full bg-sage" />Live · {data.status.crowd} · {data.status.mood}</div>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <Kpi label="Orders today" value={k.orders} hint={`${k.activeOrders} in progress`} />
        <Kpi label="Revenue" value={inr(k.revenue)} hint={`Avg ticket ${inr(k.avgOrderValue)}`} />
        <Kpi label="Avg. wait" value={`${k.avgWait}m`} hint={k.delayed ? `${k.delayed} order${k.delayed > 1 ? 's' : ''} running late` : 'No delays right now'} tone={k.delayed ? 'warn' : 'good'} />
        <Kpi label="Satisfaction" value={`${k.satisfaction}`} hint={`${sentimentWord(k.satisfaction)} · ${k.feedbackCount} responses`} tone={k.satisfaction >= 65 ? 'good' : 'warn'} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card eyebrow="Orders by hour" title={data.peakHour ? `Peak so far: ${data.peakHour}` : 'Today'}>
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={data.hours} margin={{ left: -18, right: 4, top: 6 }}>
                <CartesianGrid vertical={false} stroke={C.cream} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: C.coffee, fontSize: 11 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: C.coffee, fontSize: 11 }} />
                <Tooltip {...tooltipStyle} formatter={(v: number, n: string) => (n === 'revenue' ? inr(v) : v)} />
                <Bar dataKey="orders" name="Orders" fill={C.caramel} radius={[8, 8, 3, 3]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <AiSummary summary={summary} loading={loadingAi} onRefresh={() => loadSummary(true)} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card eyebrow="Menu" title="Popular today" action={<Link to="/admin/menu" className="text-[12.5px] font-semibold text-caramel">Manage →</Link>}>
          <ul className="space-y-2.5">
            {data.popular.slice(0, 6).map((p) => (
              <li key={p.id}>
                <div className="flex justify-between text-[13.5px]"><span className="font-medium">{p.name}</span><span className="text-coffee">{p.qty} · {inr(p.revenue)}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-cream"><div className="h-full rounded-full bg-caramel" style={{ width: `${(p.qty / maxPop) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Card>
        <Card eyebrow="Café pulse" title={`${data.pulse.overall.score}/100 right now`} action={<Link to="/admin/pulse" className="text-[12.5px] font-semibold text-caramel">Live view →</Link>}>
          <div className="grid grid-cols-2 gap-2">
            {data.pulse.topics.map((t) => (
              <div key={t.id} className="rounded-2xl bg-cream/60 px-3 py-2.5">
                <div className="text-[12px] text-coffee">{t.label}</div>
                <div className="flex items-baseline gap-1.5"><span className="font-display text-[20px]">{t.count ? t.score : '—'}</span>
                  {t.recentScore != null && t.earlierScore != null && <span className={t.recentScore >= t.earlierScore ? 'text-[11px] text-[#56604A]' : 'text-[11px] text-rose'}>{t.recentScore >= t.earlierScore ? '▲' : '▼'} {Math.abs(t.recentScore - t.earlierScore)}</span>}</div>
              </div>
            ))}
          </div>
        </Card>
        <Card eyebrow="Signals" title="Needs your attention">
          <InsightList insights={data.pulse.insights} />
        </Card>
      </div>
    </div>
  );
}
