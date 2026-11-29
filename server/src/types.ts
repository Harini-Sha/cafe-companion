// Domain types shared by the API, the demo store and (later) the Prisma store.
// The web app keeps a mirror of these in web/src/lib/types.ts.

export type Role = 'customer' | 'staff' | 'admin';

export interface Cafe {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  location: string;
  openHours: string;
  currency: 'INR';
  timezone: string;
  baristasOnShift: number;
  nowPlaying: string;
  events: CafeEvent[];
}

export interface CafeEvent {
  id: string;
  title: string;
  time: string;
  blurb: string;
}

export interface CafeTable {
  id: string;
  cafeId: string;
  label: string;
  seats: number;
  zone: string;
}

export interface MenuCategory {
  id: string;
  cafeId: string;
  slug: string;
  name: string;
  blurb: string;
  sort: number;
}

export type ArtKind = 'cup' | 'mug' | 'iced' | 'glass' | 'plate' | 'pastry' | 'sandwich' | 'bowl' | 'cake';

export interface CustomizationGroup {
  id: string;
  label: string;
  type: 'single' | 'multi';
  options: { label: string; priceDelta: number }[];
}

export interface MenuItem {
  id: string;
  cafeId: string;
  categoryId: string;
  name: string;
  price: number;
  /** One short, plain-language sentence. */
  tagline: string;
  /** Simple explanation for someone who has never been to a specialty café. */
  description: string;
  /** "Like a … but …" comparison to something familiar. */
  familiarAs?: string;
  ingredients: string[];
  /** Ingredients the guest may remove. */
  removable: string[];
  tasteNotes: string[];
  sweetness: number; // 0–5
  bitterness: number; // 0–5
  spice: number | null; // 0–5, null when not applicable
  texture: string;
  temperature: 'hot' | 'cold' | 'room';
  caffeine: 'none' | 'low' | 'medium' | 'high';
  vegetarian: boolean;
  vegan: boolean;
  glutenFree: boolean;
  dairyFree: boolean;
  allergens: string[];
  prepMinutes: number;
  calories?: number;
  sizes: { label: string; priceDelta: number }[];
  customizations: CustomizationGroup[];
  art: { kind: ArtKind; color: string; accent: string };
  imageUrl?: string;
  available: boolean;
  featured: boolean;
  createdAt: string;
}

export type OrderStatus = 'placed' | 'accepted' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type OrderMode = 'dine_in' | 'takeaway';

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  size?: string;
  options: string[];
  removed: string[];
  instructions?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  prepMinutes: number;
}

export interface Payment {
  id: string;
  method: 'pay_at_counter' | 'upi_demo' | 'card_demo';
  status: 'pending' | 'paid' | 'refunded';
  amount: number;
  createdAt: string;
}

export interface Order {
  id: string;
  cafeId: string;
  code: string;
  sessionId: string;
  userId?: string;
  items: OrderItem[];
  mode: OrderMode;
  tableLabel?: string;
  notes?: string;
  status: OrderStatus;
  subtotal: number;
  tax: number;
  total: number;
  payment: Payment;
  createdAt: string;
  acceptedAt?: string;
  preparingAt?: string;
  readyAt?: string;
  completedAt?: string;
  estimatedReadyAt: string;
  isSimulated?: boolean;
}

export interface CafeSession {
  id: string;
  cafeId: string;
  userId?: string;
  tableLabel?: string;
  mode: OrderMode;
  createdAt: string;
  lastSeenAt: string;
  /** Connect: anonymous coffee-themed alias, never the guest's real name. */
  alias: string;
  displayName?: string;
  discoverable: boolean;
  interests: string[];
  vibe?: string;
  isSimulated?: boolean;
}

export interface ConnectionRequest {
  id: string;
  cafeId: string;
  fromSessionId: string;
  toSessionId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  sharedInterests: string[];
  createdAt: string;
  respondedAt?: string;
}

export type FeedbackTopic = 'atmosphere' | 'music' | 'waiting' | 'service' | 'crowd' | 'food';
/** 3 = great, 2 = okay, 1 = needs improvement */
export type Reaction = 1 | 2 | 3;

export interface Feedback {
  id: string;
  cafeId: string;
  sessionId?: string;
  topic: FeedbackTopic;
  reaction: Reaction;
  comment?: string;
  createdAt: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'customer';
  createdAt: string;
}

export interface StaffMember {
  id: string;
  cafeId: string;
  name: string;
  email: string;
  role: 'staff' | 'admin';
  passwordHash: string;
}

export interface SentimentSummary {
  cafeId: string;
  headline: string;
  summary: string;
  actions: string[];
  source: 'gemini' | 'demo';
  generatedAt: string;
}

/** Interaction signal: what guests ask about (powers "most requested"). */
export interface MenuQuestion {
  cafeId: string;
  itemId?: string;
  kind: string;
  at: string;
}
