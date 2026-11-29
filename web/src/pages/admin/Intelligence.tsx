import { useEffect, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Skeleton } from '@/components/ui';
import { timeAgo } from '@/lib/format';
import type { Insight, PulseTimelinePoint, TopicStat } from '@/lib/types';
import { adminApi, useAdmin } from './AdminApp';
import { C, Card, InsightList, PageTitle, tooltipStyle } from './shared';
import type { OverviewData } from './Overview';

type Intel = Omit<OverviewData, 'status' | 'pulse'> & {
  pulse: { overall: { score: number; count: number }; topics: TopicStat[]; insights: Insight[]; timeline: PulseTimelinePoint[]; comments: { id: string; topic: string; reaction: number; comment: string; createdAt: string }[] };
};
const FACE = { 3: '😊', 2: '😐', 1: '😕' } as Record<number, string>;
const axis = { tickLine: false, axisLine: false, tick: { fill: C.coffee, fontSize: 11 } };

export default function Intelligence() {
  const pulseTick = useAdmin((s) => s.pulseTick);
  const [d, setD] = useState<Intel | null>(null);
  useEffect(() => { adminApi<Intel>('/intelligence').then(setD).catch(() => undefined); }, [pulseTick]);
  if (!d) return <div className="grid gap-4 md:grid-cols-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64" />)}</div>;
  const peak = [...d.hours].sort((a, b) => b.orders - a.orders).slice(0, 3);

  return (
    <div>
      <PageTitle eyebrow="Café intelligence" title="What guests feel, ask for and do" />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card eyebrow="Sentiment trend" title="Guest sentiment through the day">
          <div className="h-60">
            <ResponsiveContainer>
              <AreaChart data={d.pulse.timeline} margin={{ left: -18, right: 6, top: 6 }}>
                <defs><linearGradient id="sent" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.caramel} stopOpacity={0.35} /><stop offset="100%" stopColor={C.caramel} stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid vertical={false} stroke={C.cream} />
                <XAxis dataKey="label" {...axis} /><YAxis domain={[0, 100]} {...axis} />
                <Tooltip {...tooltipStyle} />
                <Area type="monotone" dataKey="score" name="Overall" stroke={C.caramel} strokeWidth={2.5} fill="url(#sent)" />
                <Area type="monotone" dataKey="waiting" name="Waiting" stroke={C.rose} strokeWidth={1.5} fill="none" strokeDasharray="4 4" connectNulls />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex gap-4 text-[12px] text-coffee"><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-caramel" />Overall</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t border-dashed border-rose" />Waiting experience</span></div>
        </Card>

        <Card eyebrow="Waiting time analysis" title="Orders vs. average wait by hour">
          <div className="h-60">
            <ResponsiveContainer>
              <ComposedChart data={d.hours} margin={{ left: -18, right: -10, top: 6 }}>
                <CartesianGrid vertical={false} stroke={C.cream} />
                <XAxis dataKey="label" {...axis} /><YAxis yAxisId="l" allowDecimals={false} {...axis} /><YAxis yAxisId="r" orientation="right" {...axis} unit="m" />
                <Tooltip {...tooltipStyle} />
                <Bar yAxisId="l" dataKey="orders" name="Orders" fill={C.latte} radius={[6, 6, 2, 2]} maxBarSize={28} />
                <Line yAxisId="r" type="monotone" dataKey="avgWait" name="Avg wait (min)" stroke={C.espresso} strokeWidth={2.5} dot={{ r: 3, fill: C.espresso }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[13px] text-coffee">Peak hours: {peak.map((p) => `${p.label} (${p.orders})`).join(', ')}. Waits rise when orders stack above ~{Math.max(4, Math.round(peak[0]?.orders * 0.7 || 0))}/hour.</p>
        </Card>

        <Card eyebrow="Actionable insights" title="What to do next">
          <InsightList insights={d.pulse.insights} />
          <div className="mt-4 grid gap-2 text-[13px] text-chocolate">
            {d.mostAsked[0] && <div className="rounded-2xl bg-cream/60 px-3.5 py-3">Guests ask most about <b>{d.mostAsked[0].name}</b> — consider a clearer menu description or a staff tasting note.</div>}
            {d.interests[0] && <div className="rounded-2xl bg-cream/60 px-3.5 py-3"><b>{d.interests[0].name}</b> is the most shared interest today — a themed meetup could fill a quiet hour.</div>}
            {peak[0] && <div className="rounded-2xl bg-cream/60 px-3.5 py-3">Schedule an extra barista around <b>{peak[0].label}</b>, your busiest hour so far.</div>}
          </div>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          <Card eyebrow="Menu questions" title="Most asked about">
            <ul className="space-y-2 text-[13.5px]">{d.mostAsked.map((m) => <li key={m.id} className="flex justify-between"><span>{m.name}</span><span className="font-semibold text-coffee">{m.questions}</span></li>)}</ul>
          </Card>
          <Card eyebrow="Connect" title="Popular interests">
            <div className="h-44">
              <ResponsiveContainer>
                <BarChart data={d.interests.slice(0, 6)} layout="vertical" margin={{ left: 0, right: 10 }}>
                  <XAxis type="number" hide /><YAxis type="category" dataKey="name" width={92} {...axis} />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="count" name="Guests" fill={C.sage} radius={[0, 6, 6, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <Card eyebrow="Customer feedback" title="Recent comments" className="xl:col-span-2">
          <ul className="grid gap-2 md:grid-cols-2">
            {d.pulse.comments.map((c) => (
              <li key={c.id} className="flex items-start gap-3 rounded-2xl bg-cream/50 px-3.5 py-3">
                <span className="text-[20px] leading-none">{FACE[c.reaction]}</span>
                <div className="min-w-0"><p className="text-[14px] text-chocolate">“{c.comment}”</p><div className="mt-0.5 text-[11.5px] capitalize text-coffee">{c.topic} · {timeAgo(c.createdAt)}</div></div>
              </li>
            ))}
            {d.pulse.comments.length === 0 && <li className="text-[13.5px] text-coffee">No written feedback yet today.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
