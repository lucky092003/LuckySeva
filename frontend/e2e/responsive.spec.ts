import { expect, test, type Page } from '@playwright/test';
import { apiBase, booking, openApp, screens, type AppRole } from './fixtures';

async function expectNoPageOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => {
    const root = document.documentElement;
    const containers = document.querySelectorAll<HTMLElement>(
      '.marketplace .screen-enter, .marketplace .overflow-y-auto, .marketplace .ls-tabs, .web-app-navbar'
    );
    const overflow = Array.from(containers)
      .filter(element => element.clientWidth && !element.classList.contains('overflow-x-auto'))
      .map(element => element.scrollWidth - element.clientWidth);
    return Math.max(root.scrollWidth - root.clientWidth, document.body.scrollWidth - root.clientWidth, ...overflow);
  })).toBeLessThanOrEqual(1);
}

const alignedScreens = new Set([
  'services', 'search', 'profile', 'booking', 'payment', 'invoice', 'bookings',
  'provider-bookings', 'provider-profile', 'provider-earnings', 'provider-detail',
]);

for (const role of ['customer', 'provider'] as const) {
  test.describe(role, () => {
    for (const language of ['en', 'hi'] as const) {
      for (const fixture of screens[role]) {
        test(`${language} · ${fixture.screen.name} fits the viewport`, async ({ page }) => {
          const errors: string[] = [];
          page.on('pageerror', (error) => errors.push(error.message));
          const missingRequests = await openApp(page, role, language, fixture);
          await expect(page.locator('html')).toHaveAttribute('lang', language);
          if (fixture.see) await expect(page.getByText(fixture.see).filter({ visible: true }).first()).toBeVisible();
          else await expect(page.locator('#root')).not.toBeEmpty();
          await expectNoPageOverflow(page);
          if (fixture.screen.name === 'booking') {
            const choice = page.getByRole('button', { name: /Meera Sharma/ });
            const name = choice.getByText('Meera Sharma', { exact: true });
            await expect(name).toBeVisible();
            expect(await name.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth)).toBe(true);
            await choice.click();
            await expect(choice).toHaveAttribute('aria-pressed', 'true');
            await expect(choice.getByText('₹647', { exact: true })).toBeVisible();
            if ((page.viewportSize()?.width ?? 0) >= 1024) {
              await expect(page.getByRole('complementary').getByText('₹647', { exact: true })).toBeVisible();
            }
          }
          const width = page.viewportSize()?.width ?? 0;
          if (width >= 1024 && alignedScreens.has(fixture.screen.name)) {
            const margin = Math.max(24, (width - 1552) / 2);
            const content = page.locator('.screen-enter .overflow-y-auto').first();
            await expect.poll(() => content.evaluate(container => {
              const items = Array.from(container.children)
                .map(child => child.getBoundingClientRect())
                .filter(rect => rect.width > 0);
              const left = Math.min(...items.map(rect => rect.left));
              const right = Math.max(...items.map(rect => rect.right));
              return [Math.round(left), Math.round(innerWidth - right)];
            })).toEqual([Math.round(margin), Math.round(margin)]);
          }
          if (fixture.screen.name === 'home' || fixture.screen.name === 'provider-home') {
            await expect(page.getByText('Fixture deep cleaning', { exact: true }).first()).toBeVisible();
            const assistant = page.getByRole('button', { name: /Open LuckySeva AI assistant/i });
            if (language === 'en') {
              await expect(assistant).toHaveCount(1);
              await assistant.click({ trial: true });
            }
            await page.screenshot({ path: test.info().outputPath('dashboard.png'), animations: 'disabled' });
          }
          expect(errors).toEqual([]);
          expect(missingRequests).toEqual([]);
        });
      }
    }
  });
}

test.describe('customer', () => {
  test('nearby professionals distinguish a failed request from an empty list', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('luckyseva.coords', JSON.stringify({ latitude: 23.22, longitude: 72.64 }));
    });
    const fixture = screens.customer.find(({ screen }) => screen.name === 'professionals')!;
    await openApp(page, 'customer', 'en', fixture);
    await expect(page.getByText('Meera Sharma').first()).toBeVisible();

    let recover = false;
    let requests = 0;
    let firstQuery = '';
    let retryQuery = '';
    await page.route(`**${apiBase}/catalog/professionals?*`, async (route) => {
      requests++;
      const query = new URL(route.request().url()).search;
      if (!recover) {
        firstQuery = query;
        await route.fulfill({ status: 503, json: { error: 'Fixture failure' } });
        return;
      }
      retryQuery = query;
      await route.fulfill({ json: [] });
    });
    await page.reload();
    await expect(page.getByRole('alert')).toHaveText('Could not load professionals.');
    await expect(page.getByText(/^0 professionals/)).toHaveCount(0);
    await expect(page.getByText('No nearby professionals found')).toHaveCount(0);

    recover = true;
    await page.getByRole('button', { name: 'Retry' }).press('Enter');
    await expect(page.getByText('No nearby professionals found')).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0);
    expect(requests).toBe(2);
    expect(retryQuery).toBe(firstQuery);
    const widen = page.getByText('Try widening your distance filter.');
    await expect(widen).toBeVisible();
    await page.getByRole('button', { name: 'Toggle filters' }).click();
    await page.locator('input[type="range"][max="50"]').press('End');
    await expect(page.getByText('You’re searching the maximum distance. Please check again later.')).toBeVisible();
    await expect(widen).toHaveCount(0);
    await expectNoPageOverflow(page);
  });

  test('booking support opens with a named close control in Hindi', async ({ page }) => {
    await openApp(page, 'customer', 'hi', { screen: { name: 'help', bookingId: booking.id } });
    const close = page.getByRole('button', { name: 'चैट बंद करें' });
    await expect(close).toBeFocused();
    await expect(page.getByRole('textbox', { name: 'संदेश लिखें...' })).toBeVisible();
    await close.press('Enter');
    await expect(page.getByRole('button', { name: /चैट करें.*सहायता अनुरोध भेजें/ })).toBeFocused();
  });

  test('support chat keeps keyboard focus on visible controls', async ({ page }) => {
    await openApp(page, 'customer', 'en', { screen: { name: 'help' } });
    const chat = page.getByRole('button', { name: /Chat.*Send a support ticket/ });
    await chat.press('Enter');

    const close = page.getByRole('button', { name: 'Close chat' });
    await expect(close).toBeFocused();
    await expect(page.getByRole('button', { name: 'How do I book a service?' })).toHaveCount(0);

    await page.keyboard.press('Tab');
    const message = page.getByRole('textbox', { name: 'Type a message...' });
    await expect(message).toBeFocused();
    await message.fill('Fixture support draft');
    await page.keyboard.press('Escape');
    await expect(chat).toBeFocused();

    await chat.press('Enter');
    await expect(page.getByRole('textbox', { name: 'Type a message...' })).toHaveValue('Fixture support draft');
    await close.press('Enter');
    await expect(chat).toBeFocused();
    await expectNoPageOverflow(page);
  });

  for (const language of ['en', 'hi'] as const) {
    test(`${language} overdue bookings display complete service and action labels`, async ({ page }, testInfo) => {
      await openApp(page, 'customer', language);
      const title = 'Ceiling Fan Repair & Installation';
      const rows = Array.from({ length: 6 }, (_, index) => ({
        ...booking, id: 'overdue-' + index, service_name: title, scheduled_date: '2025-01-01',
      }));
      await page.route(`**${apiBase}/customer/bookings`, route => route.fulfill({ json: rows }));
      await page.locator('nav:visible button').filter({ hasText: /Bookings|बुकिंग/ }).first().click();
      const cards = page.locator('.ls-card').filter({ hasText: title });
      await expect(cards).toHaveCount(rows.length);
      const card = cards.first();
      await expect(card.getByRole('button')).toHaveCount(4);
      const labels = card.locator('h2, button span');
      await expect(labels).toHaveCount(5);
      for (const label of await labels.all()) {
        await expect(label).toBeVisible();
        expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true);
      }
      await expectNoPageOverflow(page);
      await card.screenshot({ path: testInfo.outputPath('booking-card.png') });
    });
  }

  test('search uses a single rounded focus indicator', async ({ page }) => {
    await openApp(page, 'customer', 'en');
    for (const destination of ['Search', 'Services']) {
      const nav = page.getByRole('navigation', { name: 'Customer navigation' });
      await nav.getByRole('button', { name: destination, exact: true }).click();
      const field = page.locator('.ls-search input');
      await field.click();
      await expect(field).toBeFocused();
      await expect(field).toHaveCSS('outline-style', 'none');
      await expect(field).toHaveCSS('box-shadow', 'none');
      await expect(page.locator('.ls-search')).toHaveCSS('border-color', 'rgb(0, 103, 71)');
      await field.fill('clean');
      await page.keyboard.press('Tab');
      const clear = page.getByRole('button', { name: 'Clear search' });
      await expect(clear).toBeFocused();
      await expect(clear).toHaveCSS('outline-style', 'solid');
    }
  });

  for (const language of ['en', 'hi'] as const) {
    test(`${language} expanded category images`, async ({ page }, testInfo) => {
      await openApp(page, 'customer', language);
      const grid = page.locator('#home-categories');
      const toggle = page.locator('[aria-controls="home-categories"]');
      await expect(grid.getByRole('button')).toHaveCount(8);
      await toggle.click();
      await expect(grid.getByRole('button')).toHaveCount(15);
      const tiles = grid.locator('button > span[style]');
      await expect(tiles).toHaveCount(15);
      const positions = await tiles.evaluateAll(async elements => {
        const images = new Map<string, HTMLImageElement>();
        const cells = elements.map(element => {
          const style = getComputedStyle(element);
          const url = style.backgroundImage.slice(5, -2);
          if (!images.has(url)) {
            const image = new Image();
            image.src = url;
            images.set(url, image);
          }
          if (!element.clientWidth || !element.clientHeight) throw new Error('Hidden category image');
          return url + style.backgroundPosition;
        });
        await Promise.all(Array.from(images.values(), image => image.decode()));
        return cells;
      });
      expect(new Set(positions).size).toBe(15);
      await expectNoPageOverflow(page);
      await grid.screenshot({ path: testInfo.outputPath('categories.png'), animations: 'disabled' });
      await toggle.click();
      await expect(grid.getByRole('button')).toHaveCount(8);
    });
  }
});

test.describe('provider', () => {
  const jobActions = [
    { status: 'confirmed', en: 'Accept Request', hi: 'अनुरोध स्वीकार करें' },
    { status: 'assigned', en: 'Start Journey', hi: 'यात्रा शुरू करें' },
    { status: 'on_the_way', en: 'Start Service', hi: 'सेवा शुरू करें' },
    { status: 'started', en: 'Mark Complete', hi: 'काम पूरा दर्ज करें' },
  ] as const;

  for (const language of ['en', 'hi'] as const) {
    test(`${language} booking details label each job action in the selected language`, async ({ page }, testInfo) => {
      await openApp(page, 'provider', language, { screen: { name: 'provider-detail', bookingId: booking.id } });
      let status: (typeof jobActions)[number]['status'] = 'confirmed';
      await page.route(`**${apiBase}/provider/bookings/${booking.id}`, route => route.fulfill({
        json: { ...booking, status, professional_id: status === 'confirmed' ? null : booking.professional_id },
      }));

      for (const [index, jobAction] of jobActions.entries()) {
        status = jobAction.status;
        await page.reload();
        await expect(page.getByText(booking.service_name).first()).toBeVisible();
        if (status === 'confirmed' && language === 'hi' && process.env.QA_CAPTURE_BOOKING_LABELS === '1' && testInfo.project.name === 'provider-mobile') {
          await page.screenshot({ path: testInfo.outputPath('partner-booking-hindi.png'), animations: 'disabled' });
        }
        const progress = page.getByRole('list', { name: language === 'hi' ? 'बुकिंग की प्रगति' : 'Booking progress' });
        if (status === 'confirmed') {
          await expect(progress).toHaveCount(0);
        } else {
          await expect(progress.locator('[aria-current="step"]')).toHaveCount(1);
          await expect(progress.getByRole('listitem').nth(index - 1)).toHaveAttribute('aria-current', 'step');
        }
        const action = page.getByRole('button', { name: jobAction[language], exact: true });
        await expect(action).toBeEnabled();
        await expect(action).toBeInViewport();
        const viewport = page.viewportSize();
        if (viewport && viewport.width >= 1024) {
          expect(await action.evaluate(button => button.offsetWidth)).toBeLessThan(viewport.width / 3);
        }
        await expectNoPageOverflow(page);
      }
    });
  }

  test('Hindi acceptance shows a disabled progress label until the booking is assigned', async ({ page }) => {
    await openApp(page, 'provider', 'hi', { screen: { name: 'provider-detail', bookingId: booking.id } });
    let accepted = false;
    await page.route(`**${apiBase}/provider/bookings/${booking.id}`, route => route.fulfill({
      json: { ...booking, status: accepted ? 'assigned' : 'confirmed', professional_id: accepted ? booking.professional_id : null },
    }));
    const { promise, resolve } = Promise.withResolvers<void>();
    await page.route(`**${apiBase}/provider/bookings/${booking.id}/accept`, async route => {
      await promise;
      accepted = true;
      await route.fulfill({ json: booking });
    });
    await page.reload();

    const accept = page.getByRole('button', { name: 'अनुरोध स्वीकार करें', exact: true });
    await accept.focus();
    await expect(accept).toBeFocused();
    await page.keyboard.press('Enter');
    try {
      await expect(page.getByRole('button', { name: 'अपडेट हो रहा है…', exact: true })).toBeDisabled();
    } finally {
      resolve();
    }
    await expect(page.getByRole('button', { name: 'यात्रा शुरू करें', exact: true })).toBeEnabled();
  });
});

test('primary navigation stays operable across the laptop handoff', async ({ page }, testInfo) => {
  const role = testInfo.project.metadata.role as AppRole;
  await openApp(page, role, 'en');

  const primaryNav = page.getByRole('navigation', {
    name: role === 'provider' ? 'Partner navigation' : 'Customer navigation',
    exact: true,
  });
  for (const width of [1023, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(primaryNav).toHaveCount(1);
    const bookings = primaryNav.getByRole('button', { name: 'Bookings', exact: true });
    await bookings.focus();
    await expect(bookings).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(bookings).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('Fixture deep cleaning', { exact: true }).first()).toBeVisible();
    await expectNoPageOverflow(page);
  }
});

test('sign-in respects asymmetric safe areas at phone and tablet widths', async ({ page }, testInfo) => {
  const role = testInfo.project.metadata.role as AppRole;
  const screenName = role === 'provider' ? 'provider-auth' : 'auth';
  const fixture = screens[role].find(({ screen }) => screen.name === screenName);
  if (!fixture) throw new Error(`Missing sign-in fixture for ${role}`);
  await openApp(page, role, 'en', fixture);
  const formSection = page.locator(`section[aria-labelledby="${role}-auth-title"]`);

  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 650 });
    for (const [left, right] of [[24, 64], [64, 24]]) {
      await page.locator('html').evaluate((element, [left, right]) => {
        element.style.setProperty('--safe-area-inset-left', `${left}px`);
        element.style.setProperty('--safe-area-inset-right', `${right}px`);
      }, [left, right]);
      const padding = await formSection.evaluate(element => {
        const style = getComputedStyle(element);
        return { left: parseFloat(style.paddingLeft), right: parseFloat(style.paddingRight) };
      });
      expect(padding.left).toBeGreaterThanOrEqual(left);
      expect(padding.right).toBeGreaterThanOrEqual(right);
      await expectNoPageOverflow(page);
    }
  }
});

test('booking list recovers from a failed load with the keyboard', async ({ page }, testInfo) => {
  const role = testInfo.project.metadata.role as AppRole;
  await openApp(page, role, 'en');
  const endpoint = role === 'provider' ? '/provider/bookings/mine' : '/customer/bookings';
  const routePattern = `**${apiBase}${endpoint}`;
  await page.route(routePattern, (route) => route.fulfill({ status: 503, json: { error: 'Fixture unavailable' } }));
  await page.getByRole('navigation', {
    name: role === 'provider' ? 'Partner navigation' : 'Customer navigation',
    exact: true,
  }).getByRole('button', { name: 'Bookings', exact: true }).click();
  const retry = page.getByRole('button', { name: /^retry$/i });
  await expect(retry).toBeVisible();
  await page.unroute(routePattern);
  await retry.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Fixture deep cleaning', { exact: true }).first()).toBeVisible();
  await expect(retry).toHaveCount(0);
});


test('large desktop dashboard supports dark mode', async ({ page }, testInfo) => {
  const role = testInfo.project.metadata.role as AppRole;
  await page.setViewportSize({ width: 1600, height: 960 });
  await page.addInitScript(() => localStorage.setItem('luckyseva.theme', 'dark'));
  await openApp(page, role, 'en');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByText('Fixture deep cleaning', { exact: true }).first()).toBeVisible();
  await expectNoPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('dark.png'), animations: 'disabled' });
});

test('landscape navigation leaves the dashboard usable', async ({ page }, testInfo) => {
  const role = testInfo.project.metadata.role as AppRole;
  await page.setViewportSize({ width: 740, height: 360 });
  await openApp(page, role, 'hi');
  await expect(page.getByText('Fixture deep cleaning', { exact: true }).first()).toBeVisible();
  await expectNoPageOverflow(page);
  const tabs = page.locator('.ls-tabs');
  await expect(tabs).toBeVisible();
  expect(await tabs.evaluate(element => element.clientHeight)).toBeLessThan(80);
});

test.describe('customer', () => {
  test('profile selection can switch to automatic matching with no nearby professionals', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('luckyseva.coords', JSON.stringify({ latitude: 23.21, longitude: 72.63 }));
    });
    await openApp(page, 'customer', 'en', {
      screen: { name: 'booking', serviceId: 'service-1', professionalId: 'partner-1' },
      noNearby: true,
    });
    const next = page.getByRole('button', { name: 'Continue' });
    const auto = page.getByRole('button', { name: /Match me with a professional/ });
    await expect(page.getByText(/Review your professional and final price/)).toBeVisible();
    await expect(next).toBeDisabled();
    await auto.click();
    await expect(auto).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Review the final price before confirming/)).toBeVisible();
    await next.click();
    await expect(page.getByRole('group', { name: 'Select a date' })).toBeVisible();
  });
});
