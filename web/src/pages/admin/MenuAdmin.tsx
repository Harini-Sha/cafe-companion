import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Plus, Search, Trash2, Star, Upload, Coffee } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ImportMenu } from './ImportMenu';
import { Button, Chip, EmptyState, Sheet, Skeleton, Toggle } from '@/components/ui';
import { ItemArt } from '@/components/menu/ItemArt';
import { cx, inr } from '@/lib/format';
import type { ArtKind, MenuCategory, MenuItem } from '@/lib/types';
import { useApp } from '@/state/app';
import { adminApi, useAdmin } from './AdminApp';
import { PageTitle } from './shared';

const KINDS: ArtKind[] = ['cup', 'mug', 'iced', 'glass', 'plate', 'bowl', 'pastry', 'sandwich', 'cake'];

export default function MenuAdmin() {
  const role = useAdmin((s) => s.auth?.staff.role);
  const toast = useApp((s) => s.toast);
  const [data, setData] = useState<{ categories: MenuCategory[]; items: MenuItem[] } | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [editing, setEditing] = useState<Partial<MenuItem> | null>(null);
  const isAdmin = role === 'admin';
  const [params, setParams] = useSearchParams();
  const importOpen = params.get('import') != null;
  const setImport = (v: boolean) => { const p = new URLSearchParams(params); if (v) p.set('import', '1'); else p.delete('import'); setParams(p, { replace: true }); };

  const load = () => adminApi<{ categories: MenuCategory[]; items: MenuItem[] }>('/menu').then(setData);
  useEffect(() => { void load(); }, []);

  const patch = async (m: MenuItem, body: Partial<MenuItem>) => {
    setData((d) => d && { ...d, items: d.items.map((x) => (x.id === m.id ? { ...x, ...body } : x)) });
    try { await adminApi(`/menu/${m.id}`, { method: 'PATCH', body }); toast({ title: body.available === false ? `${m.name} marked sold out` : 'Saved', tone: 'success' }); }
    catch (e) { toast({ title: 'Could not save', body: (e as Error).message, tone: 'error' }); void load(); }
  };

  const items = useMemo(() => data?.items.filter((m) => (cat === 'all' || m.categoryId === cat) && m.name.toLowerCase().includes(q.toLowerCase())) ?? [], [data, cat, q]);

  return (
    <div>
      <PageTitle eyebrow="Menu management" title="Your menu" action={isAdmin && <div className="flex gap-2"><Button variant="secondary" onClick={() => setImport(true)}><Upload className="h-4 w-4" />Import menu</Button><Button onClick={() => setEditing({ categoryId: data?.categories[0]?.id, art: { kind: 'cup', color: '#79543D', accent: '#F4EBDD' }, available: true, sizes: [], customizations: [], ingredients: [], removable: [], tasteNotes: [], allergens: [], vegetarian: true, temperature: 'hot', caffeine: 'none', prepMinutes: 5, sweetness: 0, bitterness: 0, spice: null, price: 200 })}><Plus className="h-4 w-4" />New item</Button></div>} />
      {data && data.items.length === 0 && (
        <div className="mb-6 rounded-[24px] bg-white/80 shadow-soft"><EmptyState icon={<Coffee className="h-8 w-8" />} title="Your menu is empty" body={isAdmin ? 'Paste your menu as text — one item per line with its price — and we’ll write guest-friendly explanations for every item.' : 'Ask an admin to import the menu.'} action={isAdmin && <Button size="lg" onClick={() => setImport(true)}><Upload className="h-4 w-4" />Import your menu</Button>} /></div>
      )}
      {!isAdmin && <p className="-mt-3 mb-4 text-[13px] text-coffee">Staff can mark items sold out. Prices and recipes are edited by admins.</p>}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1"><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-coffee/60" /><input className="field rounded-full py-2.5 pl-10" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto"><Chip active={cat === 'all'} onClick={() => setCat('all')}>All</Chip>{data?.categories.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}</div>
      </div>

      <div className="overflow-hidden rounded-[24px] bg-white/80 shadow-soft">
        {!data ? <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div> : (
          <ul className="divide-y divide-cream">
            {items.map((m) => (
              <li key={m.id} className={cx('flex items-center gap-3 px-4 py-3 md:gap-4', !m.available && 'bg-cream/40')}>
                <div className="h-12 w-12 shrink-0"><ItemArt item={m} rounded="rounded-xl" /></div>
                <button className="min-w-0 flex-1 text-left" onClick={() => isAdmin && setEditing(m)} disabled={!isAdmin}>
                  <div className="flex items-center gap-1.5 truncate font-semibold">{m.name}{m.featured && <Star className="h-3.5 w-3.5 fill-caramel text-caramel" />}</div>
                  <div className="truncate text-[12px] text-coffee">{data.categories.find((c) => c.id === m.categoryId)?.name} · {m.prepMinutes} min · {[m.vegan ? 'Vegan' : m.vegetarian ? 'Veg' : 'Non-veg', m.glutenFree && 'GF'].filter(Boolean).join(' · ')}</div>
                </button>
                <PriceCell item={m} editable={isAdmin} onSave={(price) => patch(m, { price })} />
                <div className="flex items-center gap-2"><span className={cx('hidden text-[12px] font-semibold sm:inline', m.available ? 'text-[#56604A]' : 'text-rose')}>{m.available ? 'Available' : 'Sold out'}</span><Toggle checked={m.available} onChange={(v) => patch(m, { available: v })} label={`${m.name} available`} /></div>
              </li>
            ))}
            {items.length === 0 && <li className="p-8 text-center text-[14px] text-coffee">No items match.</li>}
          </ul>
        )}
      </div>
      {isAdmin && <ImportMenu open={importOpen} hasItems={!!data?.items.length} onClose={() => setImport(false)} onDone={() => { setImport(false); void load(); }} />}
      {data && <ItemEditor key={editing?.id ?? 'new'} item={editing} categories={data.categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />}
    </div>
  );
}

function PriceCell({ item, editable, onSave }: { item: MenuItem; editable: boolean; onSave: (p: number) => void }) {
  const [v, setV] = useState(String(item.price));
  useEffect(() => setV(String(item.price)), [item.price]);
  if (!editable) return <span className="w-20 text-right font-semibold">{inr(item.price)}</span>;
  return (
    <label className="flex w-24 items-center rounded-xl bg-cream/60 px-2 focus-within:ring-2 focus-within:ring-caramel/40">
      <span className="text-[13px] text-coffee">₹</span>
      <input aria-label={`${item.name} price`} inputMode="numeric" className="w-full bg-transparent px-1 py-1.5 text-right text-[14px] font-semibold outline-none" value={v}
        onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} onBlur={() => { const n = Number(v); if (n && n !== item.price) onSave(n); else setV(String(item.price)); }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
    </label>
  );
}

const L = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => <label className={cx('block', className)}><span className="mb-1.5 block text-[12.5px] font-semibold text-chocolate">{label}</span>{children}</label>;
const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function ItemEditor({ item, categories, onClose, onSaved }: { item: Partial<MenuItem> | null; categories: MenuCategory[]; onClose: () => void; onSaved: () => void }) {
  const toast = useApp((s) => s.toast);
  const [f, setF] = useState<Partial<MenuItem>>(item ?? {});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof MenuItem>(k: K, v: MenuItem[K]) => setF((p) => ({ ...p, [k]: v }));
  const isNew = !item?.id;

  const upload = (file: File) => {
    if (!file.type.startsWith('image/')) return setErr('Please choose an image file.');
    const img = new Image();
    img.onload = () => {
      const max = 720, scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      set('imageUrl', c.toDataURL('image/jpeg', 0.82));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => setErr('That image could not be read.');
    img.src = URL.createObjectURL(file);
  };

  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const { id, cafeId: _c, createdAt: _d, orderedRecently: _o, ...body } = f as MenuItem & { cafeId?: string; createdAt?: string };
      await adminApi(isNew ? '/menu' : `/menu/${id}`, { method: isNew ? 'POST' : 'PUT', body: { ...body, imageUrl: body.imageUrl ?? '' } });
      toast({ title: isNew ? 'Item added to the menu' : 'Item updated', tone: 'success' });
      onSaved();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!item?.id || !confirm(`Remove ${item.name} from the menu? This cannot be undone.`)) return;
    try { await adminApi(`/menu/${item.id}`, { method: 'DELETE' }); toast({ title: 'Item removed' }); onSaved(); } catch (e) { setErr((e as Error).message); }
  };


  return (
    <Sheet open={!!item} onClose={onClose} label="Edit menu item" wide>
      {item && (
        <div className="p-5 md:p-7">
          <div className="eyebrow">{isNew ? 'New item' : 'Edit item'}</div>
          <h2 className="mt-1 text-[26px]">{f.name || 'Untitled item'}</h2>
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-[200px_1fr]">
            <div>
              <div className="aspect-square"><ItemArt item={{ art: f.art!, imageUrl: f.imageUrl, name: f.name ?? '' }} /></div>
              <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-full bg-cream py-2 text-[13px] font-semibold hover:bg-latte/50"><ImagePlus className="h-4 w-4" />Upload photo<input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
              {f.imageUrl && <button className="mt-1 w-full text-[12px] text-coffee hover:text-rose" onClick={() => set('imageUrl', undefined)}>Use illustration instead</button>}
              <div className="mt-3 grid grid-cols-3 gap-1">{KINDS.map((k) => <button key={k} onClick={() => set('art', { ...f.art!, kind: k })} className={cx('rounded-lg py-1 text-[11px] capitalize', f.art?.kind === k ? 'bg-espresso text-warm' : 'bg-cream')}>{k}</button>)}</div>
              <div className="mt-2 flex gap-2"><input type="color" aria-label="Main colour" value={f.art?.color} onChange={(e) => set('art', { ...f.art!, color: e.target.value })} className="h-8 w-full rounded" /><input type="color" aria-label="Accent colour" value={f.art?.accent} onChange={(e) => set('art', { ...f.art!, accent: e.target.value })} className="h-8 w-full rounded" /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <L label="Name"><input className="field" value={f.name ?? ''} onChange={(e) => set('name', e.target.value)} /></L>
              <div className="grid grid-cols-2 gap-3">
                <L label="Price (₹)"><input className="field" inputMode="numeric" value={f.price ?? ''} onChange={(e) => set('price', Number(e.target.value.replace(/\D/g, '')))} /></L>
                <L label="Prep (min)"><input className="field" inputMode="numeric" value={f.prepMinutes ?? ''} onChange={(e) => set('prepMinutes', Number(e.target.value.replace(/\D/g, '')) || 1)} /></L>
              </div>
              <L label="Category"><select className="field" value={f.categoryId} onChange={(e) => set('categoryId', e.target.value)}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></L>
              <L label="Served"><select className="field" value={f.temperature} onChange={(e) => set('temperature', e.target.value as MenuItem['temperature'])}><option value="hot">Hot</option><option value="cold">Cold</option><option value="room">Room temperature</option></select></L>
              <L label="One-line tagline" className="sm:col-span-2"><input className="field" maxLength={120} value={f.tagline ?? ''} onChange={(e) => set('tagline', e.target.value)} /></L>
              <L label="Plain-language description" className="sm:col-span-2"><textarea rows={3} className="field resize-none" maxLength={600} value={f.description ?? ''} onChange={(e) => set('description', e.target.value)} /></L>
              <L label="Ingredients (comma separated)" className="sm:col-span-2"><input className="field" defaultValue={f.ingredients?.join(', ')} onBlur={(e) => set('ingredients', list(e.target.value))} /></L>
              <L label="Guests can remove"><input className="field" defaultValue={f.removable?.join(', ')} onBlur={(e) => set('removable', list(e.target.value))} /></L>
              <L label="Allergens"><input className="field" defaultValue={f.allergens?.join(', ')} onBlur={(e) => set('allergens', list(e.target.value))} /></L>
              <L label="Taste notes"><input className="field" defaultValue={f.tasteNotes?.join(', ')} onBlur={(e) => set('tasteNotes', list(e.target.value))} /></L>
              <L label="Texture"><input className="field" value={f.texture ?? ''} onChange={(e) => set('texture', e.target.value)} /></L>
              <L label={`Sweetness · ${f.sweetness ?? 0}/5`}><input type="range" min={0} max={5} value={f.sweetness ?? 0} onChange={(e) => set('sweetness', Number(e.target.value))} className="w-full accent-[#B98255]" /></L>
              <L label={`Bitterness · ${f.bitterness ?? 0}/5`}><input type="range" min={0} max={5} value={f.bitterness ?? 0} onChange={(e) => set('bitterness', Number(e.target.value))} className="w-full accent-[#B98255]" /></L>
              <L label={`Spice · ${f.spice == null ? 'n/a' : `${f.spice}/5`}`}><input type="range" min={-1} max={5} value={f.spice ?? -1} onChange={(e) => set('spice', Number(e.target.value) < 0 ? null : Number(e.target.value))} className="w-full accent-[#B98255]" /></L>
              <L label="Caffeine"><select className="field" value={f.caffeine} onChange={(e) => set('caffeine', e.target.value as MenuItem['caffeine'])}>{['none', 'low', 'medium', 'high'].map((c) => <option key={c} value={c}>{c}</option>)}</select></L>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                {(['vegetarian', 'vegan', 'glutenFree', 'dairyFree', 'featured', 'available'] as const).map((k) => (
                  <Chip key={k} active={!!f[k]} onClick={() => set(k, !f[k])}>{({ vegetarian: 'Vegetarian', vegan: 'Vegan', glutenFree: 'Gluten-free', dairyFree: 'Dairy-free', featured: 'Featured', available: 'Available' })[k]}</Chip>
                ))}
              </div>
            </div>
          </div>
          {err && <div role="alert" className="mt-4 rounded-2xl bg-rose/10 px-4 py-3 text-[13.5px] text-rose">{err}</div>}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Button size="lg" loading={busy} onClick={save}>{isNew ? 'Add to menu' : 'Save changes'}</Button>
            <Button size="lg" variant="ghost" onClick={onClose}>Cancel</Button>
            {!isNew && <Button variant="danger" className="ml-auto" onClick={remove}><Trash2 className="h-4 w-4" />Remove</Button>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
