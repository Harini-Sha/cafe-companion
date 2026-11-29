export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const minutesUntil = (iso: string) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 60_000));

export const timeAgo = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : new Date(iso).toLocaleDateString();
};

export const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export const STATUS_LABEL: Record<string, string> = {
  placed: 'Order placed', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready for pickup', completed: 'Collected', cancelled: 'Cancelled',
};

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export const sentimentWord = (s: number) => (s >= 75 ? 'Great' : s >= 55 ? 'Good' : s >= 40 ? 'Mixed' : 'Needs care');
