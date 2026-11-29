import { memo, useId } from 'react';
import type { MenuItem } from '@/lib/types';
import { cx } from '@/lib/format';

/**
 * Soft, illustrated "photo" for each menu item, drawn in SVG so it is crisp,
 * tiny and on-palette. Uploaded images (owner dashboard) take precedence.
 */
export const ItemArt = memo(function ItemArt({ item, className, rounded = 'rounded-3xl' }: { item: Pick<MenuItem, 'art' | 'imageUrl' | 'name'>; className?: string; rounded?: string }) {
  const id = useId().replace(/:/g, '');
  if (item.imageUrl) {
    return <img src={item.imageUrl} alt={item.name} loading="lazy" className={cx('h-full w-full object-cover', rounded, className)} />;
  }
  const { kind, color, accent } = item.art;
  return (
    <div className={cx('relative h-full w-full overflow-hidden bg-cream grain', rounded, className)} role="img" aria-label={item.name}>
      <svg viewBox="0 0 200 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id={`bg${id}`} cx="50%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#FAF7F1" />
            <stop offset="100%" stopColor="#EADBC6" />
          </radialGradient>
          <linearGradient id={`body${id}`} x1="0" x2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="70%" stopColor="#F4EBDD" />
            <stop offset="100%" stopColor="#E2CFB6" />
          </linearGradient>
          <linearGradient id={`liq${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
          <filter id={`sh${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
        </defs>
        <rect width="200" height="160" fill={`url(#bg${id})`} />
        <circle cx="160" cy="28" r="34" fill={accent} opacity=".18" />
        <ellipse cx="100" cy="134" rx="62" ry="9" fill="#3B241B" opacity=".18" filter={`url(#sh${id})`} />
        {kind === 'cup' && (
          <g>
            <ellipse cx="100" cy="126" rx="62" ry="12" fill="#FFFFFF" />
            <ellipse cx="100" cy="124" rx="48" ry="8" fill="#EFE3D2" />
            <path d="M146 82c16-2 20 22 2 26" stroke="#F1E6D6" strokeWidth="9" fill="none" strokeLinecap="round" />
            <path d="M54 72h92c0 34-14 52-46 52S54 106 54 72z" fill={`url(#body${id})`} />
            <ellipse cx="100" cy="72" rx="46" ry="11" fill={color} />
            <path d="M100 66c-9-6-18 2-10 9 4 4 10 6 10 6s6-2 10-6c8-7-1-15-10-9z" fill={accent} opacity=".9" />
          </g>
        )}
        {kind === 'mug' && (
          <g>
            <path d="M138 66c22-2 24 34 0 36" stroke="#F1E6D6" strokeWidth="10" fill="none" strokeLinecap="round" />
            <rect x="60" y="54" width="80" height="74" rx="18" fill={`url(#body${id})`} />
            <ellipse cx="100" cy="58" rx="38" ry="9" fill={color} />
            <ellipse cx="100" cy="57" rx="28" ry="6" fill={accent} opacity=".85" />
            <path d="M84 40c-4-8 6-10 2-18M100 38c-4-8 6-10 2-18M116 40c-4-8 6-10 2-18" stroke="#B98255" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity=".35" />
          </g>
        )}
        {kind === 'iced' && (
          <g>
            <rect x="112" y="14" width="7" height="70" rx="3" transform="rotate(14 115 50)" fill="#87917A" />
            <path d="M66 40h68l-8 88a8 8 0 0 1-8 7H82a8 8 0 0 1-8-7z" fill="#FFFFFF" opacity=".55" />
            <path d="M70 66h60l-5.6 62a6 6 0 0 1-6 5.4H81.6a6 6 0 0 1-6-5.4z" fill={`url(#liq${id})`} />
            <rect x="80" y="54" width="18" height="18" rx="4" fill="#FFFFFF" opacity=".75" transform="rotate(-12 89 63)" />
            <rect x="102" y="58" width="17" height="17" rx="4" fill="#FFFFFF" opacity=".7" transform="rotate(10 110 66)" />
            <path d="M70 42h60" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
        {kind === 'glass' && (
          <g>
            <path d="M68 46h64l-6 82a7 7 0 0 1-7 6H81a7 7 0 0 1-7-6z" fill="#FFFFFF" opacity=".5" />
            <path d="M71 64h58l-4.6 63a6 6 0 0 1-6 5.4H81.6a6 6 0 0 1-6-5.4z" fill={`url(#liq${id})`} opacity=".95" />
            {[[86, 110], [104, 96], [96, 120], [112, 114], [90, 84]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.2} fill="#FFFFFF" opacity=".6" />)}
            <circle cx="128" cy="52" r="16" fill="#E9C46A" /><circle cx="128" cy="52" r="12" fill="#F4D58D" />
            <path d="M128 40v24M116 52h24M120 44l16 16M136 44l-16 16" stroke="#E9C46A" strokeWidth="1.2" />
          </g>
        )}
        {kind === 'plate' && (
          <g>
            <ellipse cx="100" cy="112" rx="70" ry="22" fill="#FFFFFF" />
            <ellipse cx="100" cy="110" rx="54" ry="15" fill="#F4EBDD" />
            <path d="M62 94c0-14 76-18 78-2l-4 18c-2 6-68 8-72 0z" fill="#D9A35F" />
            <path d="M66 92c6-10 64-12 70-2-4 8-62 10-70 2z" fill={color} />
            {[[80, 90], [96, 86], [112, 90], [124, 88], [88, 94]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.4} fill={accent} />)}
            <circle cx="132" cy="80" r="4" fill="#87917A" /><circle cx="70" cy="82" r="3" fill="#87917A" />
          </g>
        )}
        {kind === 'bowl' && (
          <g>
            <rect x="150" y="96" width="38" height="9" rx="4.5" fill="#3B241B" />
            <ellipse cx="100" cy="102" rx="60" ry="24" fill="#3B241B" />
            <ellipse cx="100" cy="98" rx="52" ry="18" fill={color} />
            <ellipse cx="82" cy="96" rx="13" ry="8" fill="#FFFFFF" /><circle cx="82" cy="95" r="5" fill={accent} />
            <ellipse cx="116" cy="100" rx="13" ry="8" fill="#FFFFFF" /><circle cx="116" cy="99" r="5" fill={accent} />
            {[[96, 86], [132, 92], [70, 106], [104, 108]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.6} fill="#87917A" />)}
          </g>
        )}
        {kind === 'pastry' && (
          <g>
            <ellipse cx="100" cy="116" rx="66" ry="14" fill="#FFFFFF" />
            <path d="M46 104c8-30 34-46 54-46s46 16 54 46c-12 6-22-6-28-2-8 6-18 8-26 8s-18-2-26-8c-6-4-16 8-28 2z" fill={color} />
            <path d="M70 70c6 12 6 26 2 36M100 60v48M130 70c-6 12-6 26-2 36" stroke={accent} strokeWidth="3" fill="none" opacity=".55" strokeLinecap="round" />
            <path d="M58 92c10-22 30-30 42-30" stroke="#FFFFFF" strokeWidth="3" opacity=".35" fill="none" strokeLinecap="round" />
          </g>
        )}
        {kind === 'sandwich' && (
          <g>
            <ellipse cx="100" cy="118" rx="66" ry="14" fill="#FFFFFF" />
            <rect x="54" y="92" width="92" height="22" rx="8" fill="#F4E4C8" />
            <rect x="52" y="82" width="96" height="14" rx="5" fill={color} />
            <path d="M52 80c10-6 20 4 30-2s20 4 30-2 20 4 36 0v6H52z" fill="#87917A" />
            <rect x="54" y="52" width="92" height="28" rx="10" fill="#F4E4C8" />
            <rect x="54" y="52" width="92" height="8" rx="4" fill={accent} opacity=".7" />
          </g>
        )}
        {kind === 'cake' && (
          <g>
            <ellipse cx="100" cy="120" rx="64" ry="13" fill="#FFFFFF" />
            <path d="M52 112V74l96-20v58z" fill={color} />
            <path d="M52 74l96-20 4 6-96 20z" fill={accent} />
            <path d="M148 54v58l6-2V60z" fill={accent} opacity=".9" />
            <path d="M60 88c20-2 40-8 80-16" stroke="#FFFFFF" strokeWidth="2" opacity=".35" />
          </g>
        )}
      </svg>
    </div>
  );
});
