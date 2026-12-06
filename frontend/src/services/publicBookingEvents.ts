// Send anonymous funnel events through the customer site's Vercel Web Analytics.
type AnalyticsWindow = Window & {
  va?: (type: string, event: { name: string }) => void;
  vaq?: unknown[][];
};
function track(name: string) {
  const browser = window as AnalyticsWindow;
  if (!browser.va) {
    browser.vaq ??= [];
    browser.va = (...args) => { browser.vaq?.push(args); };
    const script = document.createElement('script');
    script.defer = true;
    script.src = '/_vercel/insights/script.js';
    document.head.appendChild(script);
  }
  browser.va('event', { name });
}

export const selectPublicService = () => track('Public service selected');
const pending = new Set<string>();
export function rememberPublicBooking(id: string) {
  pending.add(id);
  try { sessionStorage.setItem('public-booking-' + id, '1'); } catch { /* Memory fallback. */ }
}
export function confirmPublicBooking(id: string) {
  let matched = pending.delete(id);
  try {
    const key = 'public-booking-' + id;
    matched ||= sessionStorage.getItem(key) === '1';
    sessionStorage.removeItem(key);
  } catch { /* Memory fallback. */ }
  if (matched) track('Public service booking confirmed');
}
