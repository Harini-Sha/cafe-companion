import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUp, Sparkles } from 'lucide-react';
import { Sheet } from '@/components/ui';
import { ItemArt } from './ItemArt';
import { api } from '@/lib/api';
import { cx, inr } from '@/lib/format';
import { useApp } from '@/state/app';

interface Msg { role: 'user' | 'model'; text: string; recs?: { itemId: string; reason: string }[]; followUps?: string[]; error?: boolean }

const STARTERS = [
  'I want something cold, not too sweet and without chocolate',
  "It's my first time at a specialty café — what should I try?",
  'Something vegan and filling to eat',
  'A strong coffee that is not bitter',
  'Something caffeine-free and refreshing',
];

export function AssistantLauncher({ onClick }: { onClick: () => void }) {
  return (
    <motion.button initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} onClick={onClick}
      className="fixed bottom-[92px] right-4 z-30 flex items-center gap-2 rounded-full bg-espresso py-3 pl-4 pr-5 text-[14px] font-semibold text-warm shadow-lift md:bottom-8 md:right-8">
      <span className="relative grid h-7 w-7 place-items-center rounded-full bg-caramel text-espresso"><Sparkles className="h-4 w-4" /></span>
      Ask the menu
    </motion.button>
  );
}

export function MenuAssistant({ open, onClose, onOpenItem, initial }: { open: boolean; onClose: () => void; onOpenItem: (id: string) => void; initial?: string }) {
  const { slug, token, menu, info } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);
  useEffect(() => { if (open && initial && msgs.length === 0) void send(initial); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open, initial]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    const history = msgs.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { role: 'user', text: message }]);
    setInput('');
    setBusy(true);
    try {
      const r = await api<{ reply: string; recommendations: { itemId: string; reason: string }[]; followUps: string[] }>(`/cafes/${slug}/ai/assistant`, { body: { message, history }, token });
      setMsgs((m) => [...m, { role: 'model', text: r.reply, recs: r.recommendations, followUps: r.followUps }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'model', text: (e as Error).message, error: true }]);
    } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={onClose} label="Menu assistant">
      <div className="flex h-[82vh] flex-col md:h-[70vh]">
        <div className="px-6 pb-3 pt-2 md:pt-6">
          <div className="eyebrow">Menu guide{info?.aiMode === 'demo' && ' · demo mode'}</div>
          <h2 className="mt-1 text-[24px]">What are you in the mood for?</h2>
          <p className="mt-1 text-[13.5px] text-coffee">Describe it in your own words — temperature, sweetness, diet, budget. I only suggest what's on today's menu.</p>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-3">
          {msgs.length === 0 && (
            <div className="grid gap-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-2xl bg-white/80 px-4 py-3 text-left text-[14px] text-chocolate shadow-soft transition hover:bg-cream">{s}</button>
              ))}
            </div>
          )}
          <AnimatePresence initial={false}>
            {msgs.map((m, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cx('max-w-[88%]', m.role === 'user' ? 'rounded-3xl rounded-br-lg bg-espresso px-4 py-2.5 text-[14px] text-warm' : '')}>
                  {m.role === 'user' ? m.text : (
                    <div className="space-y-3">
                      <p className={cx('flex gap-2 text-[14.5px] leading-relaxed', m.error ? 'text-rose' : 'text-chocolate')}><Sparkles className="mt-1 h-4 w-4 shrink-0 text-caramel" />{m.text}</p>
                      {m.recs?.map((r) => {
                        const it = menu?.items.find((x) => x.id === r.itemId);
                        if (!it) return null;
                        return (
                          <motion.button key={r.itemId} whileHover={{ y: -2 }} onClick={() => onOpenItem(it.id)} className="flex w-full items-center gap-3 rounded-2xl bg-white/90 p-2.5 text-left shadow-soft">
                            <div className="h-16 w-16 shrink-0"><ItemArt item={it} rounded="rounded-xl" /></div>
                            <div className="min-w-0 flex-1">
                              <div className="flex justify-between gap-2"><span className="text-[15px] font-semibold text-espresso">{it.name}</span><span className="text-[13px] font-semibold text-chocolate">{inr(it.price)}</span></div>
                              <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-coffee">{r.reason}</p>
                            </div>
                          </motion.button>
                        );
                      })}
                      {i === msgs.length - 1 && m.followUps && (
                        <div className="flex flex-wrap gap-2">{m.followUps.map((f) => <button key={f} onClick={() => send(f)} className="rounded-full bg-cream px-3 py-1.5 text-[12.5px] font-medium text-chocolate hover:bg-latte/50">{f}</button>)}</div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {busy && <div className="flex gap-1.5 pl-6">{[0, 1, 2].map((i) => <motion.span key={i} className="h-2 w-2 rounded-full bg-caramel" animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.12 }} />)}</div>}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex items-center gap-2 border-t border-latte/25 px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="e.g. something warm with no caffeine" className="field flex-1 rounded-full" aria-label="Ask the menu" />
          <button type="submit" disabled={!input.trim() || busy} aria-label="Send" className="grid h-11 w-11 place-items-center rounded-full bg-espresso text-warm transition disabled:opacity-40"><ArrowUp className="h-5 w-5" /></button>
        </form>
      </div>
    </Sheet>
  );
}
