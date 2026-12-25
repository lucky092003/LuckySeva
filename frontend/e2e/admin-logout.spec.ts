import { expect, test } from '@playwright/test';

test('admin logout clears local credentials before a rejected push cleanup and survives reload', async ({ page }) => {
  await page.addInitScript(() => {
    // Seed the fixture once per tab. addInitScript runs on reload too; without
    // this guard it would restore the test token after the logout being tested.
    if (!sessionStorage.getItem('luckyseva.e2e.admin-logout-seeded')) {
      localStorage.setItem('luckyseva.adminAuthed', 'true');
      localStorage.setItem('luckyseva_api_token', 'e2e-fixture-session');
      sessionStorage.setItem('luckyseva.e2e.screen-stack', JSON.stringify([{ name: 'admin-dashboard' }]));
      sessionStorage.setItem('luckyseva.e2e.admin-logout-seeded', 'true');
    }
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { getRegistration: async () => { throw new Error('push cleanup unavailable'); } },
    });
  });

  const authorizationHeaders: string[] = [];
  const postLogoutAuthorizationHeaders: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1') return route.abort();
    if (!url.pathname.startsWith('/__fixture_api__/')) return route.continue();
    if (url.pathname.endsWith('/auth/me')) {
      authorizationHeaders.push(route.request().headers().authorization ?? '');
      return route.fulfill({ json: { role: 'admin', profile: null } });
    }
    if (url.pathname.endsWith('/admin/stats')) {
      postLogoutAuthorizationHeaders.push(route.request().headers().authorization ?? '');
      return route.fulfill({ json: { bookings: 0, customers: 0, providers: 0, reviews: 0, today_revenue: 0, recent_bookings: [] } });
    }
    if (url.pathname.endsWith('/admin/bookings') || url.pathname.endsWith('/admin/professionals')) {
      return route.fulfill({ json: [] });
    }
    return route.fulfill({ json: {} });
  });

  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const drawer = page.getByRole('dialog', { name: 'Admin menu' });
    await expect(drawer.getByRole('button', { name: 'Providers', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).not.toBeVisible();
  }
  await page.getByRole('button', { name: 'Logout' }).click();

  await expect(page.getByRole('heading', { name: 'Admin Login' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('luckyseva_api_token'))).toBeNull();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('luckyseva.adminAuthed'))).toBe('false');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Logout' })).toHaveCount(0);
  expect(authorizationHeaders).toEqual(['Bearer e2e-fixture-session']);

  await page.evaluate(async () => {
    const testWindow = window as Window & {
      __luckysevaE2EApi?: { admin: { stats: () => Promise<unknown> } };
    };
    const api = testWindow.__luckysevaE2EApi;
    if (!api) throw new Error('The E2E API bridge was not installed.');
    await api.admin.stats();
  });
  expect(postLogoutAuthorizationHeaders).toEqual(['']);

  await expect.poll(() => page.evaluate(() => localStorage.getItem('luckyseva_api_token'))).toBeNull();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('luckyseva.adminAuthed'))).toBe('false');
});
