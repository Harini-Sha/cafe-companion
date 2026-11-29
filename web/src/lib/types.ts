// Mirror of server/src/types.ts (public shapes only).
export type ArtKind = 'cup' | 'mug' | 'iced' | 'glass' | 'plate' | 'pastry' | 'sandwich' | 'bowl' | 'cake';
export type OrderStatus = 'placed' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type OrderMode = 'dine_in' | 'takeaway';
export type FeedbackTopic = 'atmosphere' | 'music' | 'waiting' | 'service' | 'crowd' | 'food';

export interface CustomizationGroup { id: string; label: string; type: 'single' | 'multi'; options: { label: string; priceDelta: number }[] }

export interface MenuItem {
  id: string; categoryId: string; name: string; price: number; tagline: string; description: string; familiarAs?: string;
  ingredients: string[]; removable: string[]; tasteNotes: string[]; sweetness: number; bitterness: number; spice: number | null;
  texture: string; temperature: 'hot' | 'cold' | 'room'; caffeine: 'none' | 'low' | 'medium' | 'high';
  vegetarian: boolean; vegan: boolean; glutenFree: boolean; dairyFree: boolean; allergens: string[]; prepMinutes: number; calories?: number;
  sizes: { label: string; priceDelta: number }[]; customizations: CustomizationGroup[];
  art: { kind: ArtKind; color: string; accent: string }; imageUrl?: string; available: boolean; featured: boolean; orderedRecently?: number;
}
export interface MenuCategory { id: string; slug: string; name: string; blurb: string; sort: number }

export interface CafeStatus {
  crowd: string; busyness: number; mood: string; nowPlaying: string; waitMinutes: number; activeOrders: number; guestsDiscovering: number; sentiment: number;
}
export interface CafeInfo {
  cafe: { slug: string; name: string; tagline: string; location: string; openHours: string; currency: string; timezone: string; events: { id: string; title: string; time: string; blurb: string }[] };
  status: CafeStatus;
  tables: { label: string; zone: string; seats: number }[];
  interests: string[];
  topics: { id: FeedbackTopic; label: string; question: string }[];
  aiMode: 'gemini' | 'demo';
}

export interface OrderItem { id: string; menuItemId: string; name: string; size?: string; options: string[]; removed: string[]; instructions?: string; quantity: number; unitPrice: number; lineTotal: number }
export interface Order {
  id: string; code: string; items: OrderItem[]; mode: OrderMode; tableLabel?: string; notes?: string; status: OrderStatus;
  subtotal: number; tax: number; total: number; payment: { method: string; status: string; amount: number };
  createdAt: string; acceptedAt?: string; preparingAt?: string; readyAt?: string; completedAt?: string; estimatedReadyAt: string; delayed: boolean;
}

export interface SelfSession { id: string; tableLabel: string | null; mode: OrderMode; alias: string; displayName: string | null; discoverable: boolean; interests: string[]; vibe: string | null }
export interface Profile {
  id: string; alias: string; vibe: string | null; interests: string[]; shared: string[];
  connection: { id: string; status: 'pending' | 'accepted' | 'declined' | 'cancelled'; direction: 'incoming' | 'outgoing' } | null;
}

export interface TopicStat { id: FeedbackTopic; label: string; question?: string; score: number; count: number; great: number; okay: number; poor: number; recentScore?: number | null; earlierScore?: number | null }
export interface Insight { level: 'good' | 'watch' | 'act'; text: string; topic: FeedbackTopic }
export interface PulseTimelinePoint { hour: number; label: string; score: number; count: number; waiting: number | null; atmosphere: number | null }

export interface CartLine {
  key: string; menuItemId: string; name: string; quantity: number; size?: string; options: string[]; removed: string[]; instructions?: string; unitPrice: number;
}
