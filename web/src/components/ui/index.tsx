import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { forwardRef, useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X, Loader2 } from 'lucide-react';
import { cx } from '@/lib/format';
import { useApp } from '@/state/app';

// ── Button ──────────────────────────────────────────────────────────────────
type Variant = 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-espresso text-warm shadow-lift hover:bg-chocolate',
  secondary: 'bg-white text-espresso shadow-soft hover:bg-cream',
  soft: 'bg-cream text-chocolate hover:bg-latte/50',
  ghost: 'text-chocolate hover:bg-cream/70',
  danger: 'bg-rose/10 text-rose hover:bg-rose/15',
};
const SIZES = { sm: 'h-9 px-3.5 text-[13px] gap-1.5', md: 'h-11 px-5 text-[14px] gap-2', lg: 'h-14 px-7 text-[15px] gap-2.5' };

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant; size?: keyof typeof SIZES; loading?: boolean; children?: ReactNode;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }, ref) => (
  <motion.button
    ref={ref}
    whileTap={{ scale: 0.97 }}
    whileHover={{ y: -1 }}
    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
    disabled={disabled || loading}
    className={cx('inline-flex select-none items-center justify-center rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50', VARIANTS[variant], SIZES[size], className)}
    {...rest}
  >
    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
    {children}
  </motion.button>
));

export const LinkButton = ({ to, variant = 'primary', size = 'md', className, children }: { to: string; variant?: Variant; size?: keyof typeof SIZES; className?: string; children: ReactNode }) => (
  <Link to={to} className={cx('inline-flex items-center justify-center rounded-full font-semibold transition-all hover:-translate-y-px active:scale-[.97]', VARIANTS[variant], SIZES[size], className)}>
    {children}
  </Link>
);

// ── Chip ────────────────────────────────────────────────────────────────────
export const Chip = ({ active, onClick, children, className, icon }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string; icon?: ReactNode }) => (
  <motion.button
    type="button"
    whileTap={{ scale: 0.95 }}
    onClick={onClick}
    aria-pressed={active}
    className={cx(
      'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors',
      active ? 'bg-espresso text-warm' : 'bg-white/80 text-chocolate shadow-[inset_0_0_0_1px_rgba(121,84,61,0.14)] hover:bg-cream',
      className,
    )}
  >
    {icon}
    {children}
  </motion.button>
);

export const Badge = ({ children, tone = 'cream', className }: { children: ReactNode; tone?: 'cream' | 'sage' | 'caramel' | 'rose' | 'dark'; className?: string }) => {
  const tones = { cream: 'bg-cream text-chocolate', sage: 'bg-sage/15 text-[#56604A]', caramel: 'bg-caramel/15 text-[#8A5A33]', rose: 'bg-rose/10 text-rose', dark: 'bg-espresso text-warm' };
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold', tones[tone], className)}>{children}</span>;
};

// ── Skeleton / empty / error ────────────────────────────────────────────────
export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cx('relative overflow-hidden rounded-2xl bg-cream', className)}>
    <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/60 to-transparent" />
  </div>
);

export const EmptyState = ({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) => (
  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center px-6 py-14 text-center">
    <div className="mb-5 grid h-20 w-20 place-items-center rounded-full bg-cream text-caramel shadow-inset animate-floaty">{icon}</div>
    <h3 className="text-xl text-espresso">{title}</h3>
    {body && <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-coffee">{body}</p>}
    {action && <div className="mt-6">{action}</div>}
  </motion.div>
);

export const Spinner = ({ className }: { className?: string }) => <Loader2 className={cx('h-5 w-5 animate-spin text-caramel', className)} />;

// ── Section header ──────────────────────────────────────────────────────────
export const SectionHeader = ({ eyebrow, title, action, className }: { eyebrow?: string; title: string; action?: ReactNode; className?: string }) => (
  <div className={cx('mb-4 flex items-end justify-between gap-4', className)}>
    <div>
      {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
      <h2 className="text-[22px] leading-tight text-espresso md:text-[26px]">{title}</h2>
    </div>
    {action}
  </div>
);

// ── Segmented control ───────────────────────────────────────────────────────
export function Segmented<T extends string>({ value, options, onChange, className }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('relative flex rounded-full bg-cream p-1', className)} role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('relative z-10 flex-1 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold transition-colors', value === o.value ? 'text-espresso' : 'text-coffee')}>
          {value === o.value && <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 -z-10 rounded-full bg-white shadow-soft" transition={{ type: 'spring', stiffness: 500, damping: 35 }} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── Meter (taste profile) ───────────────────────────────────────────────────
export const Meter = ({ label, value, max = 5, words }: { label: string; value: number; max?: number; words?: string[] }) => (
  <div>
    <div className="mb-1.5 flex justify-between text-[12px]"><span className="font-semibold text-chocolate">{label}</span><span className="text-coffee">{words?.[Math.round(value)] ?? `${value}/${max}`}</span></div>
    <div className="flex gap-1">
      {Array.from({ length: max }).map((_, i) => (
        <motion.span key={i} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: i * 0.05 }} className={cx('h-1.5 flex-1 origin-left rounded-full', i < value ? 'bg-caramel' : 'bg-latte/35')} />
      ))}
    </div>
  </div>
);

// ── Sheet: bottom sheet on mobile, centred dialog on desktop ───────────────
export function Sheet({ open, onClose, children, label, wide }: { open: boolean; onClose: () => void; children: ReactNode; label: string; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={label}>
          <motion.div className="absolute inset-0 bg-espresso/35 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            initial={{ y: '100%', opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className={cx('relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-warm shadow-lift md:rounded-[28px]', wide ? 'md:max-w-3xl' : 'md:max-w-lg')}
          >
            <div className="sticky top-0 z-10 flex justify-center bg-gradient-to-b from-warm via-warm/90 to-transparent pb-2 pt-3 md:hidden"><span className="h-1.5 w-10 rounded-full bg-latte" /></div>
            <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-20 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-chocolate shadow-soft transition hover:bg-cream"><X className="h-4 w-4" /></button>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ── Toaster ─────────────────────────────────────────────────────────────────
export function Toaster() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: -16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.96 }}
            className={cx('pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl px-4 py-3 shadow-lift backdrop-blur', t.tone === 'error' ? 'bg-[#FBEDE8] text-rose' : 'bg-espresso/95 text-warm')}>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold">{t.title}</div>
              {t.body && <div className={cx('mt-0.5 text-[13px]', t.tone === 'error' ? 'text-rose/80' : 'text-latte')}>{t.body}</div>}
            </div>
            {t.action && <Link to={t.action.to} onClick={() => dismiss(t.id)} className="mt-0.5 shrink-0 rounded-full bg-caramel px-3 py-1 text-[12px] font-semibold text-espresso">{t.action.label}</Link>}
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="mt-0.5 opacity-60 hover:opacity-100"><X className="h-4 w-4" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ── Reveal on scroll ────────────────────────────────────────────────────────
export const Reveal = ({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) => (
  <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }} className={className}>
    {children}
  </motion.div>
);

export const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
    className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-sage' : 'bg-latte/60')}>
    <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 32 }} className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow', checked ? 'right-1' : 'left-1')} />
  </button>
);
