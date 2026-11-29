/**
 * Menu import & enrichment — how any café brings its own menu.
 *
 * 1. parseMenuText(): accepts pasted text, CSV or JSON from the café.
 * 2. enrichItems(): turns "Iced French Vanilla Latte ₹370" into a full,
 *    guest-friendly item (plain-language description, ingredients, taste,
 *    allergens, prep time, illustration). Uses Gemini with structured output
 *    when configured, and a built-in coffee-shop knowledge base otherwise.
 *    Every enriched item carries a confidence so owners review guesses.
 */
import type { ArtKind, CustomizationGroup, MenuItem } from '../types';
import { geminiJSON } from './gemini';

export interface RawItem { name: string; price: number; category: string; description?: string }
export type EnrichedDraft = Omit<MenuItem, 'id' | 'cafeId' | 'categoryId' | 'createdAt'> & {
  category: string;
  confidence: 'high' | 'medium' | 'low';
  source: 'gemini' | 'knowledge-base';
};

// ── Parsing ────────────────────────────────────────────────────────────────

const PRICE = /(?:₹|rs\.?|inr)?\s*(\d{2,5})(?:\.\d{1,2})?\s*(?:\/-)?\s*$/i;

export function parseMenuText(input: string): RawItem[] {
  const text = input.trim();
  if (!text) return [];
  if (text.startsWith('[') || text.startsWith('{')) {
    const data = JSON.parse(text);
    const arr: unknown[] = Array.isArray(data) ? data : data.items ?? [];
    return arr.map((x) => {
      const o = x as Record<string, unknown>;
      return { name: String(o.name ?? '').trim(), price: Number(o.price) || 0, category: String(o.category ?? 'Menu').trim(), description: o.description ? String(o.description) : undefined };
    }).filter((x) => x.name);
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const header = lines[0].toLowerCase();
  if (header.includes(',') && header.includes('name') && header.includes('price')) {
    const cols = splitCsv(lines[0]).map((c) => c.toLowerCase().trim());
    const idx = (k: string) => cols.findIndex((c) => c.startsWith(k));
    return lines.slice(1).map((l) => {
      const v = splitCsv(l);
      return { name: v[idx('name')]?.trim() ?? '', price: Number(String(v[idx('price')] ?? '').replace(/[^\d.]/g, '')) || 0, category: (idx('cat') >= 0 ? v[idx('cat')] : 'Menu')?.trim() || 'Menu', description: idx('desc') >= 0 ? v[idx('desc')]?.trim() || undefined : undefined };
    }).filter((x) => x.name);
  }
  // Free text: category headings on their own line, items as "Name … price".
  const out: RawItem[] = [];
  let category = 'Menu';
  for (const raw of lines) {
    const line = raw.replace(/^[-•*·\d.)\s]+(?=[A-Za-z])/, '');
    const m = line.match(PRICE);
    if (!m) {
      if (line.length <= 40) category = titleCase(line.replace(/[:\-–—]+$/, '').trim());
      continue;
    }
    let name = line.slice(0, m.index).replace(/[\s.\-–—:|]+$/, '').trim();
    let description: string | undefined;
    const split = name.split(/\s[-–—|]\s|\s\(\s?|:\s/);
    if (split.length > 1 && split[0].length > 2) { description = name.slice(split[0].length).replace(/^[\s\-–—|(:]+|\)$/g, '').trim() || undefined; name = split[0].trim(); }
    if (name) out.push({ name, price: Number(m[1]), category, description });
  }
  return out;
}

function splitCsv(line: string) {
  const out: string[] = []; let cur = ''; let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// ── Knowledge base ─────────────────────────────────────────────────────────

interface Base {
  re: RegExp;
  about: string; // plain-language explanation
  familiar?: string;
  ingredients: string[];
  notes: string[];
  sweet: number; bitter: number; spice?: number | null;
  texture: string;
  temp?: 'hot' | 'cold' | 'room';
  caffeine: MenuItem['caffeine'];
  dairy: boolean; gluten?: boolean; egg?: boolean; meat?: boolean; nuts?: boolean;
  prep: number;
  art: [ArtKind, string, string];
  drink: boolean;
}

const B: Base[] = [
  { re: /affogato/, about: 'A scoop of vanilla ice cream "drowned" in a hot shot of espresso — half dessert, half coffee.', ingredients: ['Espresso', 'Vanilla ice cream'], notes: ['Vanilla', 'Bittersweet', 'Creamy'], sweet: 3, bitter: 2, texture: 'Melting and creamy', temp: 'room', caffeine: 'medium', dairy: true, prep: 3, art: ['cup', '#F4EBDD', '#3B241B'], drink: true },
  { re: /cold brew/, about: 'Coffee steeped in cold water for many hours, then served over ice. Naturally smooth and less acidic than iced coffee.', familiar: 'Like iced black coffee, but smoother.', ingredients: ['Cold-brewed coffee', 'Ice'], notes: ['Chocolatey', 'Smooth', 'Clean finish'], sweet: 0, bitter: 2, texture: 'Light and crisp', temp: 'cold', caffeine: 'high', dairy: false, prep: 2, art: ['iced', '#3B241B', '#D8B99A'], drink: true },
  { re: /pour.?over|v60|chemex|aeropress|filter coffee|french press/, about: 'Black coffee brewed slowly by hand so you can taste the bean’s origin — lighter and more delicate than espresso.', ingredients: ['Single-origin coffee', 'Hot water'], notes: ['Fruity', 'Floral', 'Clean'], sweet: 0, bitter: 2, texture: 'Light, tea-like', temp: 'hot', caffeine: 'high', dairy: false, prep: 6, art: ['cup', '#6B4430', '#E9C46A'], drink: true },
  { re: /tonic/, about: 'Espresso poured over chilled tonic water and ice — fizzy, bright and refreshing, a little bitter, not sweet.', familiar: 'Like a coffee soda.', ingredients: ['Espresso', 'Tonic water', 'Ice'], notes: ['Citrus', 'Bittersweet', 'Sparkling'], sweet: 1, bitter: 3, texture: 'Fizzy', temp: 'cold', caffeine: 'medium', dairy: false, prep: 3, art: ['glass', '#8C5A3C', '#E9C46A'], drink: true },
  { re: /frapp|blended|frappe/, about: 'Coffee blended with milk and ice into a thick, frosty drink — like a coffee milkshake.', familiar: 'Like a coffee milkshake.', ingredients: ['Coffee', 'Milk', 'Ice', 'Sugar syrup'], notes: ['Sweet', 'Creamy', 'Frosty'], sweet: 4, bitter: 1, texture: 'Thick and icy', temp: 'cold', caffeine: 'medium', dairy: true, prep: 4, art: ['iced', '#C9A27B', '#FAF7F1'], drink: true },
  { re: /cold coffee/, about: 'Chilled coffee shaken with milk and a little sugar — the classic Indian café cold coffee.', ingredients: ['Coffee', 'Milk', 'Sugar', 'Ice'], notes: ['Creamy', 'Sweet', 'Comforting'], sweet: 3, bitter: 1, texture: 'Smooth and creamy', temp: 'cold', caffeine: 'medium', dairy: true, prep: 3, art: ['iced', '#B98255', '#F4EBDD'], drink: true },
  { re: /matcha/, about: 'Stone-ground Japanese green tea whisked and mixed with milk. Earthy and grassy, gently caffeinated.', familiar: 'Like green tea, but creamy and richer.', ingredients: ['Matcha', 'Milk'], notes: ['Grassy', 'Umami', 'Creamy'], sweet: 2, bitter: 2, texture: 'Smooth and creamy', caffeine: 'low', dairy: true, prep: 3, art: ['iced', '#87917A', '#F4EBDD'], drink: true },
  { re: /mocha/, about: 'Espresso with chocolate and steamed milk — a cross between a latte and a hot chocolate.', familiar: 'Like a latte that met a hot chocolate.', ingredients: ['Espresso', 'Chocolate sauce', 'Milk'], notes: ['Chocolate', 'Roasty', 'Sweet'], sweet: 3, bitter: 2, texture: 'Rich and velvety', caffeine: 'medium', dairy: true, prep: 4, art: ['mug', '#5A3424', '#D8B99A'], drink: true },
  { re: /spanish latte/, about: 'Espresso with milk and sweetened condensed milk. Creamy, sweet and less bitter than a regular latte.', familiar: 'Like a latte with a spoon of condensed milk.', ingredients: ['Espresso', 'Milk', 'Sweetened condensed milk'], notes: ['Caramelised milk', 'Creamy', 'Sweet'], sweet: 4, bitter: 1, texture: 'Creamy and rich', caffeine: 'medium', dairy: true, prep: 4, art: ['cup', '#D8B99A', '#FAF7F1'], drink: true },
  { re: /flat white/, about: 'A double espresso with a thin layer of velvety milk. Stronger coffee taste than a latte.', ingredients: ['Double espresso', 'Micro-foamed milk'], notes: ['Toffee', 'Smooth', 'Bold'], sweet: 1, bitter: 2, texture: 'Velvety', caffeine: 'high', dairy: true, prep: 4, art: ['cup', '#B98255', '#F4EBDD'], drink: true },
  { re: /cappuccino/, about: 'Espresso with steamed milk and a thick, airy cap of milk foam. Lighter in the mouth than a latte.', ingredients: ['Espresso', 'Steamed milk', 'Milk foam'], notes: ['Cocoa', 'Roasted', 'Light'], sweet: 1, bitter: 2, texture: 'Light and foamy', caffeine: 'high', dairy: true, prep: 4, art: ['mug', '#A87A55', '#F4EBDD'], drink: true },
  { re: /cortado|piccolo|macchiato/, about: 'A small espresso softened with a splash of milk — strong, short and balanced.', ingredients: ['Espresso', 'Steamed milk'], notes: ['Caramel', 'Cocoa', 'Bold'], sweet: 1, bitter: 3, texture: 'Short and silky', caffeine: 'high', dairy: true, prep: 3, art: ['cup', '#79543D', '#D8B99A'], drink: true },
  { re: /latte/, about: 'Espresso with plenty of steamed milk and a thin layer of foam. Mild, creamy and an easy first specialty coffee.', familiar: 'Like a milky coffee, smoother and less bitter.', ingredients: ['Espresso', 'Steamed milk'], notes: ['Milky', 'Smooth', 'Mellow'], sweet: 1, bitter: 1, texture: 'Smooth and creamy', caffeine: 'medium', dairy: true, prep: 4, art: ['cup', '#C9A27B', '#FAF7F1'], drink: true },
  { re: /americano|long black/, about: 'Espresso topped up with hot water — a smooth black coffee, lighter than espresso, with no milk.', familiar: 'Like regular black coffee.', ingredients: ['Espresso', 'Water'], notes: ['Roasty', 'Clean', 'Bold'], sweet: 0, bitter: 3, texture: 'Light', caffeine: 'high', dairy: false, prep: 2, art: ['cup', '#3B241B', '#79543D'], drink: true },
  { re: /espresso|ristretto|doppio/, about: 'A short, concentrated shot of coffee — about two intense sips, the base of most coffee drinks.', familiar: 'The strongest black coffee, in a tiny cup.', ingredients: ['Espresso'], notes: ['Dark chocolate', 'Nutty', 'Intense'], sweet: 0, bitter: 4, texture: 'Thin with crema', temp: 'hot', caffeine: 'high', dairy: false, prep: 2, art: ['cup', '#3B241B', '#B98255'], drink: true },
  { re: /hot chocolate|cocoa/, about: 'Real chocolate melted into steamed milk — rich and comforting, with no coffee.', ingredients: ['Chocolate', 'Milk'], notes: ['Chocolate', 'Velvety', 'Sweet'], sweet: 4, bitter: 1, texture: 'Thick and rich', temp: 'hot', caffeine: 'low', dairy: true, prep: 4, art: ['mug', '#4A2C20', '#D8B99A'], drink: true },
  { re: /chai/, about: 'Black tea simmered with milk and warming spices like ginger and cardamom.', ingredients: ['Black tea', 'Milk', 'Ginger', 'Cardamom', 'Sugar'], notes: ['Warm spice', 'Ginger', 'Malty'], sweet: 3, bitter: 1, spice: 2, texture: 'Smooth', caffeine: 'medium', dairy: true, prep: 5, art: ['mug', '#B07A4E', '#E9D3B8'], drink: true },
  { re: /lassi|milkshake|shake|smoothie/, about: 'A thick, chilled blend of milk or yoghurt with fruit or flavourings — filling and refreshing.', ingredients: ['Milk or yoghurt', 'Fruit or flavouring', 'Sugar'], notes: ['Creamy', 'Sweet', 'Chilled'], sweet: 3, bitter: 0, texture: 'Thick and smooth', temp: 'cold', caffeine: 'none', dairy: true, prep: 3, art: ['iced', '#E9C46A', '#FAF7F1'], drink: true },
  { re: /sherbet|sharbat|juice|nimbu|shikanji|mocktail|kokum|jaljeera|aam panna/, about: 'A chilled, refreshing Indian-style cooler — tangy, lightly sweet and caffeine-free.', ingredients: ['Fruit or herb extract', 'Water', 'Sugar', 'Ice'], notes: ['Tangy', 'Refreshing', 'Light'], sweet: 2, bitter: 0, texture: 'Light and refreshing', temp: 'cold', caffeine: 'none', dairy: false, prep: 2, art: ['glass', '#9E3B3B', '#87917A'], drink: true },
  { re: /iced tea|lemonade|cooler|refresher|hibiscus|kombucha|soda|boba|bubble/, about: 'A chilled, refreshing drink served over ice — light, fruity and easy on a warm day.', ingredients: ['Brewed tea or fruit base', 'Ice'], notes: ['Fruity', 'Refreshing', 'Light'], sweet: 2, bitter: 0, texture: 'Light and refreshing', temp: 'cold', caffeine: 'low', dairy: false, prep: 3, art: ['glass', '#B4624E', '#87917A'], drink: true },
  { re: /\btea\b|chamomile|earl grey|green tea|herbal/, about: 'Loose-leaf tea brewed to order. Gentle, aromatic and lighter than coffee.', ingredients: ['Loose-leaf tea', 'Hot water'], notes: ['Floral', 'Light', 'Calm'], sweet: 0, bitter: 1, texture: 'Light', temp: 'hot', caffeine: 'low', dairy: false, prep: 4, art: ['mug', '#B07A4E', '#87917A'], drink: true },
  { re: /sandwich|sando|panini|toastie|sub\b|burger|wrap|bagel|focaccia|croissant sandwich/, about: 'A freshly assembled sandwich, toasted to order.', ingredients: ['Bread', 'Filling', 'Butter'], notes: ['Savoury', 'Toasty', 'Hearty'], sweet: 0, bitter: 0, spice: 1, texture: 'Crisp outside, soft inside', temp: 'hot', caffeine: 'none', dairy: true, gluten: true, prep: 9, art: ['sandwich', '#D9A35F', '#F4EBDD'], drink: false },
  { re: /croissant/, about: 'A flaky French pastry made from dough folded with butter many times — crisp outside, soft and airy inside.', ingredients: ['Flour', 'Butter', 'Milk', 'Yeast'], notes: ['Buttery', 'Flaky', 'Toasty'], sweet: 1, bitter: 0, texture: 'Flaky and airy', temp: 'room', caffeine: 'none', dairy: true, gluten: true, egg: true, prep: 2, art: ['pastry', '#D9A35F', '#8A5A2B'], drink: false },
  { re: /cheesecake/, about: 'A rich, creamy cake made with cream cheese — smooth, tangy and indulgent.', ingredients: ['Cream cheese', 'Cream', 'Eggs', 'Sugar', 'Biscuit base'], notes: ['Creamy', 'Tangy', 'Sweet'], sweet: 3, bitter: 0, texture: 'Smooth and dense', temp: 'room', caffeine: 'none', dairy: true, gluten: true, egg: true, prep: 2, art: ['cake', '#E6C79C', '#5A3420'], drink: false },
  { re: /brownie/, about: 'A dense, fudgy chocolate square — gooey in the middle with a crackly top.', ingredients: ['Dark chocolate', 'Butter', 'Sugar', 'Flour', 'Eggs'], notes: ['Chocolate', 'Fudgy', 'Rich'], sweet: 4, bitter: 1, texture: 'Fudgy', temp: 'room', caffeine: 'low', dairy: true, gluten: true, egg: true, prep: 2, art: ['cake', '#4A2C20', '#B98255'], drink: false },
  { re: /cake|tiramisu|tart|pie|dessert|mousse|muffin|cookie|danish|scone|bun|loaf|banana bread|donut|doughnut/, about: 'A freshly baked sweet treat that pairs nicely with coffee.', ingredients: ['Flour', 'Butter', 'Sugar', 'Eggs'], notes: ['Sweet', 'Buttery', 'Comforting'], sweet: 3, bitter: 0, texture: 'Soft and moist', temp: 'room', caffeine: 'none', dairy: true, gluten: true, egg: true, prep: 2, art: ['cake', '#D9A35F', '#F4EBDD'], drink: false },
  { re: /pasta|spaghetti|penne|mac/, about: 'Pasta tossed in a freshly made sauce and finished to order.', ingredients: ['Pasta', 'Sauce', 'Cheese'], notes: ['Savoury', 'Comforting', 'Herby'], sweet: 1, bitter: 0, spice: 1, texture: 'Saucy', temp: 'hot', caffeine: 'none', dairy: true, gluten: true, prep: 12, art: ['bowl', '#D9A35F', '#B4452F'], drink: false },
  { re: /salad|bowl|poke|quinoa/, about: 'A fresh bowl of greens and grains with a light dressing.', ingredients: ['Greens', 'Grains', 'Vegetables', 'Dressing'], notes: ['Fresh', 'Light', 'Zesty'], sweet: 1, bitter: 0, spice: 0, texture: 'Crunchy and fresh', temp: 'room', caffeine: 'none', dairy: false, prep: 7, art: ['bowl', '#87917A', '#E9C46A'], drink: false },
  { re: /toast|eggs|omelette|benedict|pancake|waffle|shakshuka|breakfast/, about: 'An all-day breakfast plate, cooked to order.', ingredients: ['Toasted bread', 'Topping', 'Butter'], notes: ['Savoury', 'Comforting', 'Warm'], sweet: 1, bitter: 0, spice: 0, texture: 'Soft and toasty', temp: 'hot', caffeine: 'none', dairy: true, gluten: true, prep: 10, art: ['plate', '#E9C46A', '#D9A35F'], drink: false },
  { re: /fries|nachos|wedges|nuggets|bites|puff|samosa/, about: 'A warm, crispy snack to share — perfect with a cold drink.', ingredients: ['Potato or dough', 'Seasoning'], notes: ['Crispy', 'Salty', 'Savoury'], sweet: 0, bitter: 0, spice: 1, texture: 'Crispy', temp: 'hot', caffeine: 'none', dairy: false, gluten: true, prep: 8, art: ['plate', '#E9C46A', '#B4452F'], drink: false },
];

const FLAVOURS: { re: RegExp; ing: string; note: string; phrase: string; sweet: number; nuts?: boolean; gluten?: boolean }[] = [
  { re: /vanilla/, ing: 'Vanilla syrup', note: 'Vanilla', phrase: 'with a sweet, floral vanilla flavour', sweet: 1 },
  { re: /hazelnut/, ing: 'Hazelnut syrup', note: 'Hazelnut', phrase: 'with a toasty hazelnut flavour', sweet: 1, nuts: true },
  { re: /toffee|butterscotch/, ing: 'Toffee nut syrup', note: 'Toffee', phrase: 'with buttery toffee notes', sweet: 1 },
  { re: /caramel/, ing: 'Caramel sauce', note: 'Caramel', phrase: 'with a drizzle of caramel', sweet: 1 },
  { re: /irish/, ing: 'Irish cream syrup (non-alcoholic)', note: 'Creamy', phrase: 'with Irish cream flavour (no alcohol)', sweet: 1 },
  { re: /cinnamon/, ing: 'Cinnamon', note: 'Warm spice', phrase: 'with a warm pinch of cinnamon', sweet: 0 },
  { re: /orange|citrus/, ing: 'Orange', note: 'Citrus', phrase: 'brightened with fresh orange', sweet: 1 },
  { re: /lemon|lime/, ing: 'Lemon', note: 'Zesty', phrase: 'with a squeeze of lemon', sweet: 1 },
  { re: /mango/, ing: 'Mango', note: 'Tropical', phrase: 'with ripe mango', sweet: 2 },
  { re: /lychee|litchi/, ing: 'Lychee', note: 'Floral fruit', phrase: 'with fragrant lychee', sweet: 2 },
  { re: /berry|cranberry|strawberry|blueberry/, ing: 'Berries', note: 'Berry', phrase: 'with tangy berries', sweet: 1 },
  { re: /ube/, ing: 'Ube (purple yam)', note: 'Nutty-vanilla', phrase: 'with ube, a sweet purple yam with a vanilla-nutty taste', sweet: 1 },
  { re: /honey/, ing: 'Honey', note: 'Honey', phrase: 'sweetened with honey', sweet: 1 },
  { re: /coconut/, ing: 'Coconut', note: 'Coconut', phrase: 'with creamy coconut', sweet: 1 },
  { re: /biscoff|lotus/, ing: 'Biscoff spread', note: 'Spiced biscuit', phrase: 'with caramelised Biscoff biscuit', sweet: 2, gluten: true },
  { re: /pistachio/, ing: 'Pistachio', note: 'Pistachio', phrase: 'with nutty pistachio', sweet: 1, nuts: true },
  { re: /almond/, ing: 'Almonds', note: 'Nutty', phrase: 'with toasted almonds', sweet: 1, nuts: true },
  { re: /walnut/, ing: 'Walnuts', note: 'Nutty', phrase: 'studded with walnuts', sweet: 0, nuts: true },
];

const FILLINGS: { re: RegExp; ing: string[]; meat?: boolean; egg?: boolean; spice?: number }[] = [
  { re: /chicken/, ing: ['Chicken'], meat: true },
  { re: /ham|bacon|pepperoni|salami|pork/, ing: ['Cured meat'], meat: true },
  { re: /tuna|salmon|fish|prawn/, ing: ['Seafood'], meat: true },
  { re: /paneer/, ing: ['Paneer'] },
  { re: /egg/, ing: ['Egg'], egg: true },
  { re: /mushroom/, ing: ['Mushrooms'] },
  { re: /avocado|avo\b/, ing: ['Avocado'] },
  { re: /cheese|cheddar|mozzarella/, ing: ['Cheese'] },
  { re: /pesto/, ing: ['Basil pesto'] },
  { re: /tikka|tandoori|peri.?peri|spicy|chilli|chili|sriracha|jalape/, ing: ['Spice blend'], spice: 3 },
];

const MILK: CustomizationGroup = { id: 'milk', label: 'Milk', type: 'single', options: [{ label: 'Regular milk', priceDelta: 0 }, { label: 'Oat milk', priceDelta: 60 }, { label: 'Almond milk', priceDelta: 60 }] };
const EXTRAS: CustomizationGroup = { id: 'extras', label: 'Extras', type: 'multi', options: [{ label: 'Extra shot', priceDelta: 50 }, { label: 'Less sugar', priceDelta: 0 }, { label: 'Less ice', priceDelta: 0 }] };

export function enrichByKnowledge(raw: RawItem): EnrichedDraft {
  const n = raw.name.toLowerCase();
  const cat = raw.category.toLowerCase();
  const base = B.find((b) => b.re.test(n)) ?? (/(coffee|brew|espresso)/.test(cat) ? B.find((b) => b.re.source.startsWith('latte'))! : undefined);
  const iced = /\b(iced|ice|cold|chilled|frappe|frozen)\b/.test(n) || /\b(cold|iced|chilled)\b/.test(cat);
  const hot = /\bhot\b/.test(n);
  const flavours = FLAVOURS.filter((f) => f.re.test(n));
  const fillings = FILLINGS.filter((f) => f.re.test(n));
  const drink = base ? base.drink : /(drink|beverage|coffee|tea|brew|shake|cooler)/.test(cat);

  const ingredients = [...(base?.ingredients ?? (drink ? ['Base drink'] : ['House recipe']))];
  if (!drink && fillings.length) ingredients.splice(1, 1, ...fillings.flatMap((f) => f.ing));
  for (const f of flavours) if (!ingredients.includes(f.ing)) ingredients.push(f.ing);
  if (drink && iced && !ingredients.includes('Ice')) ingredients.push('Ice');

  const temperature: MenuItem['temperature'] = iced ? 'cold' : hot ? 'hot' : base?.temp ?? (drink ? 'hot' : 'room');
  const meat = fillings.some((f) => f.meat) || !!base?.meat;
  const egg = fillings.some((f) => f.egg) || !!base?.egg;
  const dairy = base?.dairy ?? !drink;
  const nuts = flavours.some((f) => f.nuts) || !!base?.nuts;
  const gluten = !!base?.gluten || flavours.some((f) => f.gluten);
  const spice = fillings.reduce<number | null>((s, f) => (f.spice ? Math.max(s ?? 0, f.spice) : s), base?.spice ?? (drink ? null : 0));

  const art = base?.art ?? (drink ? ['cup', '#B98255', '#F4EBDD'] : ['plate', '#D9A35F', '#F4EBDD']) as [ArtKind, string, string];
  const artKind: ArtKind = drink && iced && (art[0] === 'cup' || art[0] === 'mug') ? 'iced' : drink && temperature === 'hot' && art[0] === 'iced' ? 'mug' : art[0];
  const accentFromFlavour = flavours[0] ? ({ Vanilla: '#F4EBDD', Hazelnut: '#C9A27B', Toffee: '#D9A35F', Caramel: '#C98F4A', Citrus: '#E9A23B', Zesty: '#E9C46A', Tropical: '#F2B544', 'Floral fruit': '#E8B4B8', Berry: '#B4524E', 'Nutty-vanilla': '#8E6FB5', Pistachio: '#A3B18A' } as Record<string, string>)[flavours[0].note] : undefined;

  const generated = base
    ? `${base.about}${flavours.length ? ` This one comes ${flavours.map((f) => f.phrase).join(' and ')}.` : ''}${iced && base.temp !== 'cold' && drink ? ' Served over ice.' : ''}`
    : `${raw.name} from our ${raw.category.toLowerCase()} menu.${fillings.length ? ` Made with ${fillings.flatMap((f) => f.ing).join(', ').toLowerCase()}.` : ''} Ask the team about ingredients and allergens.`;
  // The café's own words come first; short notes get the plain-language explanation added.
  const own = raw.description?.trim().replace(/^with\b/i, 'Served with').replace(/^\w/, (c) => c.toUpperCase()).replace(/([^.!?])$/, '$1.');
  const about = own ? (own.length >= 90 || !base ? own : `${own} ${generated}`) : generated;

  const sweetness = Math.min(5, (base?.sweet ?? 1) + flavours.reduce((s, f) => s + f.sweet, 0));
  // Unknown items: don't guess allergens — the owner is asked to review them.
  const allergens = base || fillings.length ? [dairy && 'Milk', gluten && 'Gluten', egg && 'Eggs', nuts && 'Tree nuts'].filter(Boolean) as string[] : [];

  return {
    name: raw.name.trim(),
    category: raw.category,
    price: Math.round(raw.price),
    tagline: firstSentence(about),
    description: about,
    familiarAs: base?.familiar,
    ingredients,
    removable: ingredients.filter((i) => /syrup|sauce|sugar|honey|cinnamon|orange|lemon|cheese|spice|chilli|ice$/i.test(i)),
    tasteNotes: [...new Set([...flavours.map((f) => f.note), ...(base?.notes ?? ['House favourite'])])].slice(0, 4),
    sweetness,
    bitterness: base?.bitter ?? 0,
    spice,
    texture: base?.texture ?? 'Ask the team',
    temperature,
    caffeine: base?.caffeine ?? (drink ? 'medium' : 'none'),
    vegetarian: !meat,
    vegan: !meat && !dairy && !egg && !/honey/.test(n),
    glutenFree: !gluten,
    dairyFree: !dairy,
    allergens,
    prepMinutes: base?.prep ?? (drink ? 4 : 8),
    sizes: drink && (base?.prep ?? 3) > 2 ? [{ label: 'Regular', priceDelta: 0 }, { label: 'Large', priceDelta: 50 }] : [],
    customizations: drink ? (dairy ? [MILK, EXTRAS] : base?.caffeine === 'high' ? [EXTRAS] : []) : [],
    art: { kind: artKind, color: art[1], accent: accentFromFlavour ?? art[2] },
    available: true,
    featured: false,
    confidence: base ? (flavours.length || !drink ? 'medium' : 'high') : 'low',
    source: 'knowledge-base',
  };
}

const firstSentence = (s: string) => {
  const m = s.match(/^.*?[.!?](\s|$)/);
  const t = (m ? m[0] : s).trim();
  return t.length > 110 ? `${t.slice(0, 107)}…` : t;
};

/** Enrich a batch; Gemini fills in descriptions/ingredients when configured. */
export async function enrichItems(raws: RawItem[], cafeName: string): Promise<EnrichedDraft[]> {
  const kb = raws.map(enrichByKnowledge);
  const ai = await geminiJSON<{ items: { index: number; description: string; ingredients: string[]; tasteNotes: string[]; sweetness: number; bitterness: number; spice: number; temperature: string; caffeine: string; vegetarian: boolean; vegan: boolean; glutenFree: boolean; dairyFree: boolean; allergens: string[]; prepMinutes: number; texture: string; familiarAs: string }[] }>({
    system: `You write menu explanations for ${cafeName}, a café. Guests may never have visited a specialty café. For each item, infer the most likely recipe from its name and category. Plain words, no jargon; description ≤ 45 words. Be conservative with dietary claims: if unsure, mark vegan/glutenFree/dairyFree false and list likely allergens. Scales 0–5. temperature: hot|cold|room. caffeine: none|low|medium|high. spice -1 when not applicable.`,
    turns: [{ role: 'user', text: JSON.stringify(raws.map((r, index) => ({ index, ...r }))) }],
    schema: {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              index: { type: 'INTEGER' }, description: { type: 'STRING' }, ingredients: { type: 'ARRAY', items: { type: 'STRING' } }, tasteNotes: { type: 'ARRAY', items: { type: 'STRING' } },
              sweetness: { type: 'INTEGER' }, bitterness: { type: 'INTEGER' }, spice: { type: 'INTEGER' }, temperature: { type: 'STRING' }, caffeine: { type: 'STRING' },
              vegetarian: { type: 'BOOLEAN' }, vegan: { type: 'BOOLEAN' }, glutenFree: { type: 'BOOLEAN' }, dairyFree: { type: 'BOOLEAN' }, allergens: { type: 'ARRAY', items: { type: 'STRING' } },
              prepMinutes: { type: 'INTEGER' }, texture: { type: 'STRING' }, familiarAs: { type: 'STRING' },
            },
            required: ['index', 'description', 'ingredients', 'tasteNotes', 'sweetness', 'bitterness', 'temperature', 'caffeine', 'vegetarian', 'vegan', 'glutenFree', 'dairyFree', 'allergens', 'prepMinutes', 'texture'],
          },
        },
      },
      required: ['items'],
    },
    temperature: 0.3,
  });
  if (!ai) return kb;
  const clamp = (n: number) => Math.max(0, Math.min(5, Math.round(n)));
  return kb.map((d, i) => {
    const g = ai.items.find((x) => x.index === i);
    if (!g) return d;
    const temperature = (['hot', 'cold', 'room'].includes(g.temperature) ? g.temperature : d.temperature) as MenuItem['temperature'];
    return {
      ...d,
      description: g.description || d.description,
      tagline: firstSentence(g.description || d.description),
      familiarAs: g.familiarAs || d.familiarAs,
      ingredients: g.ingredients.length ? g.ingredients : d.ingredients,
      tasteNotes: g.tasteNotes.slice(0, 4),
      sweetness: clamp(g.sweetness), bitterness: clamp(g.bitterness), spice: g.spice < 0 ? null : clamp(g.spice),
      temperature, caffeine: (['none', 'low', 'medium', 'high'].includes(g.caffeine) ? g.caffeine : d.caffeine) as MenuItem['caffeine'],
      vegetarian: g.vegetarian, vegan: g.vegan && g.vegetarian, glutenFree: g.glutenFree, dairyFree: g.dairyFree, allergens: g.allergens,
      prepMinutes: Math.max(1, Math.min(60, Math.round(g.prepMinutes))), texture: g.texture || d.texture,
      art: { ...d.art, kind: d.art.kind === 'iced' && temperature === 'hot' ? 'mug' : (d.art.kind === 'cup' || d.art.kind === 'mug') && temperature === 'cold' ? 'iced' : d.art.kind },
      confidence: 'high', source: 'gemini',
    };
  });
}

export const isDrink = (m: Pick<MenuItem, 'art'>) => ['cup', 'mug', 'iced', 'glass'].includes(m.art.kind);
