import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Eye, Sparkles } from 'lucide-react';
import { cx } from '@/lib/format';
import type { Insight } from '@/lib/types';

export const C = { espresso: '#3B241B', chocolate: '#513426', coffee: '#79543D', caramel: '#B98255', latte: '#D8B99A', cream: '#F4EBDD', sage: '#87917A', rose: '#B4624E' };

export const Card = ({ title, eyebrow, action, children, className }: { title?: string; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cx('rounded-[24px] bg-white/80 p-5 shadow-soft md:p-6', className)}>
    {(title || action) && (
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>{eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}{title && <h2 className="text-[19px] leading-tight">{title}</h2>}</div>
        {action}
      </div>
    )}
    {children}
  </motion.section>
);

export const Kpi = ({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'good' | 'warn' }) => (
  <div className="rounded-[22px] bg-white/80 p-4 shadow-soft md:p-5">
    <div className="text-[12.5px] font-semibold text-coffee">{label}</div>
    <div className="mt-1.5 font-display text-[28px] leading-none text-espresso md:text-[32px]">{value}</div>
    {hint && <div className={cx('mt-2 text-[12px]', tone === 'warn' ? 'text-rose' : tone === 'good' ? 'text-[#56604A]' : 'text-coffee/80')}>{hint}</div>}
  </div>
);

export const PageTitle = ({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><div className="eyebrow">{eyebrow}</div><h1 className="mt-1 text-[28px] leading-tight md:text-[34px]">{title}</h1></div>
    {action}
  </div>
);

const LEVEL = {
  act: { icon: AlertTriangle, cls: 'bg-rose/10 text-rose', label: 'Act now' },
  watch: { icon: Eye, cls: 'bg-caramel/15 text-[#8A5A33]', label: 'Keep an eye' },
  good: { icon: CheckCircle2, cls: 'bg-sage/15 text-[#56604A]', label: 'Going well' },
};
export const InsightList = ({ insights }: { insights: Insight[] }) => (
  <ul className="space-y-2">
    {insights.length === 0 && <li className="text-[13.5px] text-coffee">No signals yet — things look steady.</li>}
    {insights.map((i) => {
      const L = LEVEL[i.level];
      return (
        <li key={i.text} className={cx('flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-[13.5px] font-medium', L.cls)}>
          <L.icon className="mt-0.5 h-4 w-4 shrink-0" /><span className="flex-1">{i.text}</span><span className="shrink-0 text-[11px] font-bold uppercase tracking-wide opacity-70">{L.label}</span>
        </li>
      );
    })}
  </ul>
);

export const AiSummary = ({ summary, loading, onRefresh }: { summary?: { headline: string; summary: string; actions: string[]; source: string; generatedAt: string }; loading?: boolean; onRefresh?: () => void }) => (
  <div className="relative overflow-hidden rounded-[24px] bg-espresso p-6 text-warm">
    <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-caramel/30 blur-3xl" />
    <div className="relative">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-latte"><Sparkles className="h-3.5 w-3.5" />{summary?.source === 'gemini' ? 'Gemini summary' : 'Smart summary · demo'}</div>
        {onRefresh && <button onClick={onRefresh} className="text-[12px] font-semibold text-latte hover:text-white">{loading ? 'Thinking…' : 'Refresh'}</button>}
      </div>
      {!summary ? <div className="mt-4 h-20 animate-pulse rounded-2xl bg-white/10" /> : (
        <>
          <h3 className="mt-3 text-[22px] leading-snug">{summary.headline}</h3>
          <p className="mt-2 text-[14px] leading-relaxed text-latte">{summary.summary}</p>
          {summary.actions.length > 0 && (
            <ol className="mt-4 space-y-1.5">
              {summary.actions.map((a, i) => <li key={a} className="flex gap-2.5 text-[13.5px]"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-caramel text-[11px] font-bold text-espresso">{i + 1}</span>{a}</li>)}
            </ol>
          )}
        </>
      )}
    </div>
  </div>
);

export const tooltipStyle = { contentStyle: { background: '#FAF7F1', border: 'none', borderRadius: 14, boxShadow: '0 8px 24px -12px rgba(59,36,27,.35)', fontSize: 12, color: '#3B241B' }, cursor: { fill: 'rgba(216,185,154,0.18)' } };
