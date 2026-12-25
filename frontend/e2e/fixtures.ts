import type { Page } from '@playwright/test';
import type { Screen } from '../src/context/app-context';
import type { Booking, Category, Professional, Profile, Service } from '../src/types';

export type AppRole = 'customer' | 'provider';
export type Language = 'en' | 'hi';
export type ScreenFixture = { screen: Screen; public?: boolean; noNearby?: boolean; see?: RegExp };

const category: Category = {
  id: 'category-1', slug: 'cleaning', name: 'Fixture Cleaning', description: 'Cleaning for your home',
  icon: 'Sparkles', color: 'emerald', sort_order: 1,
};
const categories = [
  ['electrician', 'Electrician'], ['plumber', 'Plumber'], ['ac-repair', 'AC Repair'],
  ['cleaning', 'Cleaning'], ['carpenter', 'Carpenter'], ['painting', 'Painting'],
  ['appliance-repair', 'Appliance Repair'], ['beauty-salon', 'Beauty & Salon'],
  ['pest-control', 'Pest Control'], ['physiotherapy', 'Physiotherapy'],
  ['packer-mover', 'Packer & Mover'], ['cctv-security', 'CCTV & Security'],
  ['laundry-dry-cleaning', 'Laundry & Dry Cleaning'], ['lawn-garden', 'Lawn & Garden'],
  ['other', 'Other Services'],
].map(([slug, name]) => slug === category.slug ? category : { ...category, id: slug, name, slug });

const service: Service = {
  id: 'service-1', category_id: category.id, name: 'Fixture deep cleaning',
  description: 'Kitchen and living spaces', starting_price: 499, estimated_duration: '2 hours', popular: true,
};
const professional: Professional = {
  id: 'partner-1', name: 'Meera Sharma', category_slug: category.slug, skills: ['Cleaning'],
  experience_years: 5, rating: 4.8, reviews_count: 12, completed_jobs: 24, starting_price: 499,
  avatar_url: '', distance_km: 2, status: 'available', accepting_jobs: true, bio: 'Home cleaning specialist',
  service_area: 'Gandhinagar', phone: '9000000002', email: null, latitude: 23.21, longitude: 72.63,
  service_radius_km: 15, kyc_status: 'approved',
};
const profile: Profile = {
  phone: '9000000001', name: 'Asha Patel', email: null, location: 'Gandhinagar',
  role: 'customer', created_at: '2026-10-01T08:00:00Z',
};
export const booking: Booking = {
  id: 'booking-1', customer_name: profile.name, customer_phone: profile.phone,
  customer_address: '42 Garden Road, Gandhinagar, Gujarat 382010', address_id: 'address-1',
  service_id: service.id, service_name: service.name, professional_id: professional.id,
  professional_name: professional.name, scheduled_date: '2026-12-29', scheduled_time: '10:00',
  notes: '', base_price: 499, visit_fee: 0, total_amount: 499, provider_earnings: 420,
  payment_method: 'cash', payment_status: 'cash', status: 'assigned',
  created_at: '2026-10-01T08:00:00Z', latitude: 23.21, longitude: 72.63,
};
const completed = { ...booking, id: 'completed-1', status: 'completed', payment_status: 'paid' } satisfies Booking;

const sharedScreens: ScreenFixture[] = [
  { screen: { name: 'notifications' } },
  { screen: { name: 'assistant' } },
  { screen: { name: 'help' } },
  { screen: { name: 'invoice', bookingId: completed.id }, see: /Fixture deep cleaning/ },
];

export const screens: Record<AppRole, ScreenFixture[]> = {
  customer: [
    { screen: { name: 'landing' }, public: true },
    { screen: { name: 'splash' }, public: true },
    { screen: { name: 'auth' }, public: true },
    { screen: { name: 'home' } },
    { screen: { name: 'services' }, see: /Fixture deep cleaning/ },
    { screen: { name: 'search', q: 'Fixture' }, see: /Fixture deep cleaning/ },
    { screen: { name: 'category', slug: category.slug }, see: /Fixture deep cleaning/ },
    { screen: { name: 'service', id: service.id }, see: /Fixture deep cleaning/ },
    { screen: { name: 'professionals', slug: category.slug }, see: /Meera Sharma/ },
    { screen: { name: 'professional', id: professional.id }, see: /Meera Sharma/ },
    { screen: { name: 'booking', serviceId: service.id }, see: /Fixture deep cleaning/ },
    { screen: { name: 'payment', bookingId: booking.id }, see: /Fixture deep cleaning/ },
    { screen: { name: 'booking-success', bookingId: booking.id }, see: /Fixture deep cleaning/ },
    { screen: { name: 'tracking', bookingId: booking.id }, see: /Fixture deep cleaning/ },
    { screen: { name: 'bookings' }, see: /Fixture deep cleaning/ },
    { screen: { name: 'reviews', bookingId: completed.id } },
    { screen: { name: 'profile' }, see: /Asha Patel/ },
    { screen: { name: 'refunds' } },
    { screen: { name: 'addresses' }, see: /42 Garden Road/ },
    { screen: { name: 'favourites' }, see: /Meera Sharma/ },
    ...sharedScreens,
  ],
  provider: [
    { screen: { name: 'provider-landing' }, public: true },
    { screen: { name: 'provider-auth' }, public: true },
    { screen: { name: 'provider-home' }, see: /Fixture deep cleaning/ },
    { screen: { name: 'provider-bookings' }, see: /Fixture deep cleaning/ },
    { screen: { name: 'provider-earnings' } },
    { screen: { name: 'provider-profile' }, see: /Meera Sharma/ },
    { screen: { name: 'provider-detail', bookingId: booking.id }, see: /Fixture deep cleaning/ },
    ...sharedScreens,
  ],
};

export const apiBase = '/__fixture_api__';

function responses(role: AppRole, noNearby = false): Record<string, unknown> {
  return {
    '/auth/me': role === 'provider' ? { role, profile: null, professional } : { role, profile },
    '/catalog': { categories, professionals: [professional], popular: [service] },
    '/catalog/landing': {
      stats: { categories: 1, services: 1, professionals: 1, completed_bookings: 24, reviews: 12, rating_avg: 4.8, cities: 1 },
      categories: [{ ...category, starting_price: 499, popular: true, services_count: 1 }],
      testimonials: [], cities: ['Gandhinagar'],
    },
    '/catalog/categories': [category],
    [`/catalog/categories/${category.slug}`]: { category, services: [service] },
    '/catalog/services': [service],
    [`/catalog/services/${service.id}`]: {
      service: { ...service, category }, providers: [professional], nearby: noNearby ? [] : [professional], nearby_radius_km: 10, nearby_category_slug: category.slug,
    },
    '/catalog/professionals': [professional],
    [`/catalog/professionals/${professional.id}`]: { professional, services: [{ service }], reviews: [] },
    [`/catalog/reviews/${professional.id}`]: [],
    '/catalog/search': { professionals: [professional], services: [service] },
    '/customer/profile': profile,
    '/customer/addresses': [{
      id: 'address-1', customer_phone: profile.phone, label: 'Home', full_address: booking.customer_address,
      is_default: true, latitude: booking.latitude, longitude: booking.longitude,
    }],
    '/customer/bookings': [booking, completed],
    [`/customer/bookings/${booking.id}`]: booking,
    [`/customer/bookings/${completed.id}`]: completed,
    [`/customer/bookings/${booking.id}/tracking`]: { active: false, latitude: null, longitude: null },
    '/customer/notifications': [],
    '/customer/tickets': [],
    '/customer/favourites': [professional],
    '/customer/coupons': [],
    '/customer/reviews': [],
    '/customer/refunds': [],
    '/customer/referral/me': { code: null, invited: 0, earned: 0, reward_per_friend: 50, my_referee_coupon: null },
    '/provider/me': { professional, services: [{ service }] },
    '/provider/bookings': [{ ...booking, id: 'request-1', status: 'confirmed', professional_id: null }],
    '/provider/bookings/mine': [booking, completed],
    [`/provider/bookings/${booking.id}`]: booking,
    [`/provider/bookings/${completed.id}`]: completed,
    '/provider/services': { category_slug: category.slug, services: [{ ...service, offered: true }] },
    '/provider/notifications': [],
    '/provider/earnings': { total_earnings: 860, by_date: {}, payouts: [], available: 860, on_hold: 0, settled: 0 },
    '/provider/payout-account': { bank_account: null, bank_upi_id: 'fixture@example', bank_ifsc: null },
    '/provider/dashboard': { active: 1, completed_jobs: 24, today_earnings: 420, total_earnings: 860 },
    'POST /provider/heartbeat': { ok: true, online: true },
  };
}

export async function openApp(page: Page, role: AppRole, language: Language, fixture?: ScreenFixture) {
  // Keep the assigned job and the weekly chart in the same fixture week.
  await page.clock.setFixedTime(new Date(2026, 11, 29, 8, 0));
  const payloads = responses(role, fixture?.noNearby);
  const missingRequests: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1') return route.abort();
    if (!url.pathname.startsWith(apiBase + '/')) return route.continue();
    const path = url.pathname.slice(apiBase.length);
    const method = route.request().method();
    const key = method === 'GET' ? path : `${method} ${path}`;
    if (!Object.hasOwn(payloads, key)) {
      missingRequests.push(key);
      return route.fulfill({ status: 404, json: { error: 'Missing Playwright fixture' } });
    }
    return route.fulfill({ json: payloads[key] });
  });
  await page.addInitScript(({ role, language, profile, professional, fixture }) => {
    localStorage.setItem('luckyseva.language', language);
    if (!fixture?.public) {
      localStorage.setItem('luckyseva_api_token', 'e2e-fixture-session');
      if (role === 'customer') localStorage.setItem('luckyseva.customer', JSON.stringify(profile));
      else localStorage.setItem('luckyseva.providerId', JSON.stringify(professional.id));
    }
    if (fixture) {
      const root = { name: role === 'customer' ? 'home' : 'provider-home' };
      sessionStorage.setItem('luckyseva.e2e.screen-stack', JSON.stringify(
        fixture.public || fixture.screen.name === root.name ? [fixture.screen] : [root, fixture.screen],
      ));
    }
  }, { role, language, profile, professional, fixture });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  return missingRequests;
}
