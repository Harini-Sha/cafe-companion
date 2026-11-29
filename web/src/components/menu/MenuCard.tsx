import { motion } from 'framer-motion';
import { Clock, Leaf, Flame, Snowflake } from 'lucide-react';
import type { MenuItem } from '@/lib/types';
import { cx, inr } from '@/lib/format';
import { ItemArt } from './ItemArt';

export function DietDots({ item, className }: { item: MenuItem; className?: string }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-1.5', className)}>
      {item.vegan ? <span className="rounded-full bg-sage/15 px-2 py-0.5 text-[10.5px] font-bold text-[#56604A]">VEGAN</span>
        : item.vegetarian ? <span className="inline-flex items-center gap-1 rounded-full bg-sage/15 px-2 py-0.5 text-[10.5px] font-bold text-[#56604A]"><Leaf className="h-3 w-3" />VEG</span>
          : <span className="rounded-full bg-rose/10 px-2 py-0.5 text-[10.5px] font-bold text-rose">NON-VEG</span>}
      {item.glutenFree && <span className="rounded-full bg-cream px-2 py-0.5 text-[10.5px] font-bold text-coffee">GF</span>}
      {item.dairyFree && !item.vegan && <span className="rounded-full bg-cream px-2 py-0.5 text-[10.5px] font-bold text-coffee">DAIRY-FREE</span>}
      {(item.spice ?? 0) >= 2 && <span className="inline-flex items-center gap-0.5 rounded-full bg-caramel/15 px-2 py-0.5 text-[10.5px] font-bold text-[#8A5A33]"><Flame className="h-3 w-3" />SPICY</span>}
    </div>
  );
}

export function MenuCard({ item, onOpen, trending, index = 0 }: { item: MenuItem; onOpen: () => void; trending?: number; index?: number }) {
  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.035, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
      onClick={onOpen}
      className={cx('group flex w-full flex-col overflow-hidden rounded-[26px] bg-white/75 text-left shadow-soft transition-shadow hover:shadow-lift', !item.available && 'opacity-60')}
      aria-label={`${item.name}, ${inr(item.price)}`}
    >
      <div className="relative aspect-[5/4] w-full overflow-hidden p-2">
        <div className="h-full w-full transition-transform duration-500 group-hover:scale-[1.04]"><ItemArt item={item} rounded="rounded-[20px]" /></div>
        {trending != null && <span className="absolute left-4 top-4 rounded-full bg-espresso/90 px-2.5 py-1 text-[11px] font-semibold text-warm">#{trending + 1} today</span>}
        {!item.available && <span className="absolute inset-x-4 top-4 rounded-full bg-white/90 px-3 py-1 text-center text-[12px] font-semibold text-rose">Sold out for now</span>}
        <span className="absolute bottom-4 right-4 grid h-8 w-8 place-items-center rounded-full bg-white/85 text-coffee backdrop-blur">
          {item.temperature === 'cold' ? <Snowflake className="h-4 w-4" /> : item.temperature === 'hot' ? <span className="text-[14px]">♨</span> : <span className="text-[13px]">●</span>}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[17px] leading-snug text-espresso">{item.name}</h3>
          <span className="shrink-0 pt-0.5 text-[14px] font-semibold text-chocolate">{inr(item.price)}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-coffee">{item.tagline}</p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <DietDots item={item} />
          <span className="inline-flex items-center gap-1 text-[11.5px] text-coffee/80"><Clock className="h-3.5 w-3.5" />{item.prepMinutes} min</span>
        </div>
      </div>
    </motion.button>
  );
}
