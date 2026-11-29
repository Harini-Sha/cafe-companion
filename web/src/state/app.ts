import { create } from 'zustand';
import { api, ApiError, connectSocket, storage } from '@/lib/api';
import type { CafeInfo, CafeStatus, CartLine, MenuCategory, MenuItem, Order, SelfSession } from '@/lib/types';

export const DEFAULT_CAFE = import.meta.env.VITE_CAFE_SLUG ?? 'third-wave-sample';

export interface Toast { id: number; title: string; body?: string; tone?: 'default' | 'success' | 'error'; action?: { label: string; to: string } }

interface MenuData { categories: MenuCategory[]; items: MenuItem[]; trending: string[]; recommended: string[]; daypart: string }

interface AppState {
  slug: string;
  info: CafeInfo | null;
  status: CafeStatus | null;
  menu: MenuData | null;
  token: string | null;
  session: SelfSession | null;
  user: { id: string; name: string; email: string } | null;
  orders: Order[];
  cart: CartLine[];
  toasts: Toast[];
  bootError: string | null;
  connectPing: number; // increments on connect events so Connect refetches
  boot: (opts?: { slug?: string; table?: string }) => Promise<void>;
  loadMenu: () => Promise<void>;
  loadOrders: () => Promise<void>;
  upsertOrder: (o: Order) => void;
  setToken: (t: string) => void;
  setSession: (s: SelfSession) => void;
  setUser: (u: AppState['user']) => void;
  addToCart: (l: Omit<CartLine, 'key'>) => void;
  setQty: (key: string, qty: number) => void;
  clearCart: () => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
}

const readCart = (): CartLine[] => { try { return JSON.parse(storage.get('cc.cart') ?? '[]'); } catch { return []; } };
let disconnect: (() => void) | null = null;
let toastId = 0;

export const useApp = create<AppState>((set, get) => ({
  slug: storage.get('cc.cafe') ?? DEFAULT_CAFE,
  info: null, status: null, menu: null,
  token: null, session: null, user: null, orders: [], cart: readCart(), toasts: [], bootError: null, connectPing: 0,

  async boot(opts = {}) {
    const slug = opts.slug ?? get().slug;
    if (slug !== get().slug) { storage.set('cc.cafe', slug); set({ slug, cart: [], info: null, menu: null, orders: [], session: null, user: null }); storage.set('cc.cart', '[]'); }
    set({ bootError: null });
    try {
      const info = await api<CafeInfo>(`/cafes/${slug}`);
      set({ info, status: info.status });
      void get().loadMenu();

      let token = storage.get(`cc.token.${slug}`);
      let session: SelfSession | null = null;
      if (token) {
        try {
          const me = await api<{ session: SelfSession; user: AppState['user'] }>(`/cafes/${slug}/sessions/me`, { token });
          session = me.session; set({ user: me.user });
          if (opts.table && opts.table !== session.tableLabel) {
            session = (await api<{ session: SelfSession }>(`/cafes/${slug}/sessions/me`, { method: 'PATCH', token, body: { tableLabel: opts.table, mode: 'dine_in' } })).session;
          }
        } catch (e) {
          // Expired session, or a token from another café/deployment: start fresh.
          if (e instanceof ApiError && (e.status === 401 || e.status === 403)) { token = null; set({ user: null }); } else throw e;
        }
      }
      if (!token) {
        const r = await api<{ token: string; session: SelfSession }>(`/cafes/${slug}/sessions`, { body: { tableLabel: opts.table, mode: 'dine_in' } });
        token = r.token; session = r.session;
        storage.set(`cc.token.${slug}`, token);
      }
      set({ token, session });
      void get().loadOrders();

      disconnect?.();
      disconnect = connectSocket(token, (type, data) => {
        const s = get();
        // (Re)connected: resync anything we may have missed while offline.
        if (type === 'hello') { void s.loadOrders(); void api<CafeStatus>(`/cafes/${slug}/status`).then((st) => set({ status: st })).catch(() => undefined); return; }
        if (type === 'order.updated') {
          const o = data as Order;
          const prev = s.orders.find((x) => x.id === o.id);
          s.upsertOrder(o);
          if (prev && prev.status !== o.status && o.status === 'ready') s.toast({ title: `Order ${o.code} is ready`, body: o.mode === 'dine_in' ? 'Pick it up at the counter — enjoy!' : 'Your takeaway is waiting at the counter.', tone: 'success', action: { label: 'View', to: `/orders/${o.id}` } });
          else if (prev && prev.status !== o.status && o.status === 'preparing') s.toast({ title: `The barista is making ${o.code}`, body: 'Your order is being prepared.' });
        } else if (type === 'cafe.status') set({ status: data as CafeStatus });
        else if (type === 'menu.updated') void s.loadMenu();
        else if (type === 'connect.request') { set({ connectPing: s.connectPing + 1 }); s.toast({ title: 'Someone waved at you 👋', body: 'A guest with shared interests would like to connect.', action: { label: 'See', to: '/connect' } }); }
        else if (type === 'connect.updated') {
          set({ connectPing: s.connectPing + 1 });
          const st = (data as { status: string }).status;
          if (st === 'accepted') s.toast({ title: 'Wave returned! 🎉', body: 'You are now connected — say hi at the Community Bar.', tone: 'success', action: { label: 'Open', to: '/connect' } });
        }
      });
    } catch (e) {
      set({ bootError: (e as Error).message });
    }
  },

  async loadMenu() {
    const menu = await api<MenuData>(`/cafes/${get().slug}/menu`);
    set({ menu });
  },
  async loadOrders() {
    const { token, slug } = get();
    if (!token) return;
    try {
      const r = await api<{ orders: Order[] }>(`/cafes/${slug}/orders`, { token });
      set({ orders: r.orders });
    } catch (e) {
      // Session gone (server restarted / switched café): start a fresh one quietly.
      if (e instanceof ApiError && (e.status === 401 || e.status === 403) && get().token === token) {
        storage.set(`cc.token.${slug}`, null);
        set({ token: null });
        void get().boot();
      }
    }
  },
  upsertOrder(o) {
    set((s) => ({ orders: s.orders.some((x) => x.id === o.id) ? s.orders.map((x) => (x.id === o.id ? o : x)) : [o, ...s.orders] }));
  },
  setToken(t) { storage.set(`cc.token.${get().slug}`, t); set({ token: t }); },
  setSession(session) { set({ session }); },
  setUser(user) { set({ user }); },

  addToCart(l) {
    const key = [l.menuItemId, l.size, [...l.options].sort().join('|'), [...l.removed].sort().join('|'), l.instructions ?? ''].join('::');
    set((s) => {
      const exists = s.cart.find((c) => c.key === key);
      const cart = exists ? s.cart.map((c) => (c.key === key ? { ...c, quantity: c.quantity + l.quantity } : c)) : [...s.cart, { ...l, key }];
      storage.set('cc.cart', JSON.stringify(cart));
      return { cart };
    });
  },
  setQty(key, qty) {
    set((s) => {
      const cart = qty <= 0 ? s.cart.filter((c) => c.key !== key) : s.cart.map((c) => (c.key === key ? { ...c, quantity: qty } : c));
      storage.set('cc.cart', JSON.stringify(cart));
      return { cart };
    });
  },
  clearCart() { storage.set('cc.cart', '[]'); set({ cart: [] }); },

  toast(t) {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }));
    setTimeout(() => get().dismiss(id), 5200);
  },
  dismiss(id) { set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })); },
}));

export const useItem = (id?: string) => useApp((s) => s.menu?.items.find((m) => m.id === id));
export const activeOrder = (orders: Order[]) => orders.find((o) => ['placed', 'accepted', 'preparing', 'ready'].includes(o.status));
