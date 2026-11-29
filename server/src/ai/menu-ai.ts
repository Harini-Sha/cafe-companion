/**
 * Menu intelligence: quick answers grounded in menu data, similarity, and a
 * conversational assistant (Gemini with structured output, or a rule-based
 * demo engine when no key is configured).
 */
import type { Cafe, MenuItem } from '../types';
import { geminiJSON, type GeminiTurn } from './gemini';
import { isDrink } from './enrich';
import { store } from '../store/store';
import type { PulseAggregate } from '../domain';

const level = (n: number, words: string[]) => words[Math.min(words.length - 1, Math.max(0, Math.round(n)))];

export function quickAnswer(m: MenuItem, q: string): string {
  switch (q) {
    case 'what':
      return `${m.description}${m.familiarAs ? ` ${m.familiarAs}` : ''}`;
    case 'sweet': {
      const s = level(m.sweetness, ['Not sweet at all', 'Barely sweet', 'Lightly sweet', 'Moderately sweet', 'Sweet', 'Very sweet']);
      const tip = m.sweetness >= 3 && m.customizations.some((c) => c.id === 'sweet') ? ' You can ask for it less sweet when you customise.' : '';
      const sugar = m.ingredients.find((i) => /sugar|condensed|honey|jaggery|syrup|chocolate/i.test(i));
      return `${s}.${sugar ? ` The sweetness comes from ${sugar.toLowerCase()}.` : ''}${tip}`;
    }
    case 'spicy':
      if (m.spice == null || m.spice === 0) return 'No — there is no chilli or heat in this.';
      return `${level(m.spice, ['Not spicy', 'Very mild', 'Mildly spicy', 'Medium spicy', 'Quite spicy', 'Hot'])}. ${
        m.removable.find((r) => /chilli|sriracha|pepper/i.test(r)) ? `Ask us to leave out the ${m.removable.find((r) => /chilli|sriracha|pepper/i.test(r))!.toLowerCase()} to make it milder.` : 'The warmth comes from spices rather than raw chilli.'
      }`;
    case 'inside':
      return `${m.ingredients.join(', ')}.${m.allergens.length ? ` Contains: ${m.allergens.join(', ')}.` : ' No major allergens.'}${m.vegan ? ' It is fully vegan.' : m.vegetarian ? ' It is vegetarian.' : ''}`;
    default:
      return m.description;
  }
}

/** Similarity on taste, temperature, category, diet. */
export function similarItems(cafe: Cafe, m: MenuItem, n = 3) {
  return store.menuFor(cafe.id).filter((x) => x.id !== m.id && x.available).map((x) => {
    let s = 0;
    s -= Math.abs(x.sweetness - m.sweetness) * 1.2 + Math.abs(x.bitterness - m.bitterness);
    s += x.categoryId === m.categoryId ? 2 : 0;
    s += x.temperature === m.temperature ? 1.5 : 0;
    s += x.tasteNotes.filter((t) => m.tasteNotes.includes(t)).length * 1.5;
    s += x.vegan === m.vegan ? 0.5 : 0;
    return { item: x, s };
  }).sort((a, b) => b.s - a.s).slice(0, n).map(({ item }) => ({
    itemId: item.id,
    reason: reasonFor(m, item),
  }));
}

function reasonFor(base: MenuItem, x: MenuItem) {
  if (x.temperature !== base.temperature && x.categoryId === base.categoryId) return `The ${x.temperature} take on a similar idea.`;
  if (x.sweetness < base.sweetness) return 'Similar feel, a little less sweet.';
  if (x.sweetness > base.sweetness) return 'Similar, but a touch sweeter.';
  const shared = x.tasteNotes.find((t) => base.tasteNotes.includes(t));
  return shared ? `Shares the ${shared.toLowerCase()} notes.` : 'A close match in taste and texture.';
}

// ── Conversational assistant ────────────────────────────────────────────────

export interface AssistantResult {
  reply: string;
  recommendations: { itemId: string; reason: string }[];
  followUps: string[];
  source: 'gemini' | 'demo';
}

const compact = (m: MenuItem) => ({
  id: m.id, name: m.name, price: m.price, about: m.tagline, ingredients: m.ingredients, sweetness: m.sweetness, bitterness: m.bitterness,
  spice: m.spice, temperature: m.temperature, caffeine: m.caffeine, vegan: m.vegan, vegetarian: m.vegetarian, glutenFree: m.glutenFree,
  dairyFree: m.dairyFree, allergens: m.allergens, texture: m.texture, prepMinutes: m.prepMinutes,
});

export async function menuAssistant(cafe: Cafe, message: string, history: GeminiTurn[]): Promise<AssistantResult> {
  const menu = store.menuFor(cafe.id).filter((m) => m.available);
  const ai = await geminiJSON<Omit<AssistantResult, 'source'>>({
    system: [
      `You are the friendly menu guide at ${cafe.name}, a specialty café. Help guests who may never have visited a specialty café.`,
      'Recommend ONLY items from the MENU JSON below, using their exact ids. Explain in plain words, no jargon; if you must use a term, explain it.',
      'Respect dietary needs and allergens strictly. Never invent items, prices or ingredients. Keep the reply under 70 words, warm and concise.',
      'Recommend 1–3 items with a one-sentence reason each. Offer 2–3 short follow-up questions the guest might tap.',
      `MENU: ${JSON.stringify(menu.map(compact))}`,
    ].join('\n'),
    turns: [...history.slice(-8), { role: 'user', text: message }],
    schema: {
      type: 'OBJECT',
      properties: {
        reply: { type: 'STRING' },
        recommendations: { type: 'ARRAY', items: { type: 'OBJECT', properties: { itemId: { type: 'STRING' }, reason: { type: 'STRING' } }, required: ['itemId', 'reason'] } },
        followUps: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['reply', 'recommendations', 'followUps'],
    },
  });
  if (ai) {
    const valid = ai.recommendations.filter((r) => menu.some((m) => m.id === r.itemId)).slice(0, 3);
    return { ...ai, recommendations: valid, followUps: ai.followUps.slice(0, 3), source: 'gemini' };
  }
  return { ...ruleAssistant(menu, message), source: 'demo' };
}

/** Deterministic demo assistant: parses common constraints and ranks items. */
export function ruleAssistant(menu: MenuItem[], raw: string): Omit<AssistantResult, 'source'> {
  const q = raw.toLowerCase();
  const has = (re: RegExp) => re.test(q);
  const notes: string[] = [];
  const filters: ((m: MenuItem) => boolean)[] = [];
  const boosts: ((m: MenuItem) => number)[] = [];

  if (has(/\b(cold|iced|chilled|refreshing|summer|hot day)\b/)) { filters.push((m) => m.temperature === 'cold'); notes.push('cold'); }
  else if (has(/\b(hot|warm|cozy|cosy)\b/) && !has(/not (too )?hot/)) { filters.push((m) => m.temperature === 'hot'); notes.push('warm'); }

  if (has(/(not|less|isn'?t|without being) (too |very |that )?sweet|unsweet|no sugar|sugar[- ]free/)) { filters.push((m) => m.sweetness <= 2); notes.push('not too sweet'); }
  else if (has(/\bsweet|dessert|treat|indulg/)) { boosts.push((m) => m.sweetness); notes.push('on the sweeter side'); }

  if (has(/vegan|plant[- ]based/)) { filters.push((m) => m.vegan); notes.push('vegan'); }
  else if (has(/vegetarian|no meat|veggie/)) { filters.push((m) => m.vegetarian); notes.push('vegetarian'); }
  if (has(/dairy[- ]free|lactose|no milk|without milk/)) { filters.push((m) => m.dairyFree); notes.push('dairy-free'); }
  if (has(/gluten/)) { filters.push((m) => m.glutenFree); notes.push('gluten-free'); }
  if (has(/nut allerg|no nuts|nut[- ]free/)) { filters.push((m) => !m.allergens.some((a) => /nut/i.test(a))); notes.push('nut-free'); }
  if (has(/(no|without|not) (any )?(caffeine|coffee)|decaf|caffeine[- ]free|sleep/)) { filters.push((m) => m.caffeine === 'none' || (m.caffeine === 'low' && !/espresso|coffee/i.test(m.ingredients.join()))); notes.push('caffeine-free'); }
  else if (has(/strong|wake me|energy|kick|bold/)) { boosts.push((m) => (m.caffeine === 'high' ? 3 : 0) + m.bitterness * 0.5); notes.push('strong'); }
  if (has(/(not|no|mild|without) (too )?spic/)) { filters.push((m) => (m.spice ?? 0) <= 1); notes.push('mild'); }
  else if (has(/spicy|spice|heat|chilli|chili/)) { boosts.push((m) => (m.spice ?? 0) * 1.5); notes.push('with some heat'); }

  const without = [...q.matchAll(/(?:no|without|not|hate|avoid|allergic to)\s+(?:any\s+)?([a-z]+)/g)].map((m) => m[1])
    .filter((w) => !/^(too|very|that|sweet|spicy|caffeine|coffee|milk|dairy|sugar|nuts|meat|gluten|a|the|much)$/.test(w));
  for (const w of without) {
    const stem = w.replace(/s$/, '').replace(/ate$/, '');
    filters.push((m) => !m.ingredients.some((i) => i.toLowerCase().includes(stem)));
    notes.push(`no ${w}`);
  }
  if (has(/\b(eat|hungry|food|breakfast|brunch|lunch|meal|filling|savoury|savory)\b/)) { filters.push((m) => !isDrink(m)); notes.push('something to eat'); }
  else if (has(/\b(drink|coffee|latte|beverage|sip)\b/)) filters.push((m) => isDrink(m));
  if (has(/\b(pastry|snack|light bite|bake)\b/)) filters.push((m) => m.art.kind === 'pastry' || m.art.kind === 'cake');
  const budget = q.match(/(?:under|below|less than|within)\s*(?:₹|rs\.?|inr)?\s*(\d{2,4})/);
  if (budget) { filters.push((m) => m.price <= Number(budget[1])); notes.push(`under ₹${budget[1]}`); }
  if (has(/quick|fast|in a hurry|short on time/)) { boosts.push((m) => 6 - Math.min(6, m.prepMinutes / 2)); notes.push('quick to make'); }
  if (has(/first time|new to|never had|beginner|recommend|suggest|popular|best/)) boosts.push((m) => (m.featured ? 2 : 0));

  const ranked = menu.filter((m) => filters.every((f) => f(m)))
    .map((m) => ({ m, s: boosts.reduce((s, b) => s + b(m), 0) + (m.featured ? 0.5 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.m);

  if (!ranked.length) {
    return {
      reply: `I couldn't find anything that's ${notes.join(', ')} on today's menu. Want me to loosen one of those? For example, I can include lightly sweet options.`,
      recommendations: [],
      followUps: ['Show me something refreshing', 'What is popular today?', 'Something without caffeine'],
    };
  }
  const why = (m: MenuItem) => {
    const bits = [m.tagline];
    if (notes.includes('not too sweet')) bits.push(m.sweetness === 0 ? 'No sweetness at all.' : 'Only lightly sweet.');
    if (notes.some((n) => n.startsWith('no '))) bits.push(`No ${notes.filter((n) => n.startsWith('no ')).map((n) => n.slice(3)).join(' or ')} inside.`);
    if (notes.includes('vegan') || notes.includes('dairy-free')) bits.push(m.vegan ? 'Fully vegan.' : 'Dairy-free.');
    return bits.join(' ');
  };
  return {
    reply: notes.length
      ? `Here ${ranked.length > 1 ? 'are a few picks' : 'is my pick'} that ${ranked.length > 1 ? 'are' : 'is'} ${notes.join(', ')}.`
      : `Happy to help! Here are a few guest favourites to start with — tap any of them to see what's inside.`,
    recommendations: ranked.map((m) => ({ itemId: m.id, reason: why(m) })),
    followUps: ['Which one is the least sweet?', 'Something to eat with it?', 'Anything without caffeine?'],
  };
}

// ── Aggregated feedback insights (owner dashboard) ──────────────────────────

export async function pulseSummary(cafe: Cafe, pulse: PulseAggregate) {
  const stats = {
    overall: pulse.overall,
    topics: pulse.topics.map((t) => ({ topic: t.label, score: t.score, responses: t.count, lastHour: t.recentScore, earlier: t.earlierScore })),
    signals: pulse.insights.map((i) => i.text),
    recentComments: pulse.comments.slice(0, 8).map((c) => `[${c.topic}] ${c.comment}`),
  };
  const ai = await geminiJSON<{ headline: string; summary: string; actions: string[] }>({
    system: `You analyse AGGREGATED, voluntary guest feedback for ${cafe.name}'s manager. Scores are 0–100. Be specific, calm and practical. Headline ≤ 12 words. Summary ≤ 50 words. 2–3 concrete actions the team can take in the next hour. Never speculate about individual guests.`,
    turns: [{ role: 'user', text: JSON.stringify(stats) }],
    schema: {
      type: 'OBJECT',
      properties: { headline: { type: 'STRING' }, summary: { type: 'STRING' }, actions: { type: 'ARRAY', items: { type: 'STRING' } } },
      required: ['headline', 'summary', 'actions'],
    },
    temperature: 0.3,
  });
  if (ai) return { ...ai, actions: ai.actions.slice(0, 3), source: 'gemini' as const };

  const best = [...pulse.topics].filter((t) => t.count).sort((a, b) => b.score - a.score)[0];
  const worst = [...pulse.topics].filter((t) => t.count).sort((a, b) => (a.recentScore ?? a.score) - (b.recentScore ?? b.score))[0];
  const mood = pulse.overall.score >= 70 ? 'Guests are having a good day' : pulse.overall.score >= 50 ? 'A mixed but steady day' : 'Guests are feeling some friction';
  const actions: Record<string, string> = {
    waiting: 'Move one person to the bar for the next rush and send a quick ETA update to waiting guests.',
    music: 'Lower the music a notch near the counter and check the volume from the window seats.',
    crowd: 'Open the garden deck seating and nudge the community bar for solo guests.',
    service: 'Do a quick table check-in round and clear any waiting pickups.',
    atmosphere: 'Check the lighting and temperature on the floor.',
    food: 'Taste-check the kitchen line and confirm hold times.',
  };
  return {
    headline: `${mood}${worst && worst.id !== best?.id && (worst.recentScore ?? worst.score) < 60 ? ` — watch ${worst.label.toLowerCase()}` : ''}`,
    summary: `${pulse.overall.count} voluntary responses today, overall ${pulse.overall.score}/100. ${best ? `${best.label} is the strongest area (${best.score}).` : ''} ${
      worst && (worst.recentScore ?? worst.score) < 60 ? `${worst.label} needs attention (${worst.recentScore ?? worst.score} in the last hour).` : 'No area is in trouble right now.'
    }`.trim(),
    actions: [worst && (worst.recentScore ?? worst.score) < 60 ? actions[worst.id] : null, pulse.insights.find((i) => i.level === 'watch') ? actions[pulse.insights.find((i) => i.level === 'watch')!.topic] : null, 'Thank guests who left feedback — it keeps the loop going.']
      .filter((x, i, a): x is string => !!x && a.indexOf(x) === i).slice(0, 3),
    source: 'demo' as const,
  };
}
