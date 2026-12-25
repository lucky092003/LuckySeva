import { expect, test } from '@playwright/test';
import { apiBase, booking, openApp } from './fixtures';

for (const language of ['en', 'hi'] as const) {
  test(`${language} partners see the state of a request they can accept`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.metadata.role !== 'provider', 'Partner-only screen');

    await openApp(page, 'provider', language, { screen: { name: 'provider-detail', bookingId: booking.id } });
    await page.route(`**${apiBase}/provider/bookings/${booking.id}`, route => route.fulfill({
      json: { ...booking, status: 'confirmed', professional_id: null },
    }));
    await page.reload();
    await expect(page.getByRole('button', { name: /^(Accept Request|अनुरोध स्वीकार करें)$/ })).toBeVisible();

    if (language === 'en' && process.env.QA_CAPTURE_BOOKING_STAGE === '1' && testInfo.project.name === 'provider-mobile') {
      await page.screenshot({ path: testInfo.outputPath('partner-booking-stage.png'), animations: 'disabled' });
    }
    const status = language === 'hi' ? 'आपके जवाब का इंतज़ार है' : 'Awaiting your response';
    await expect(page.getByText(status, { exact: true })).toBeVisible();
  });
}

test('direct invitations hide contact details until accepted', async ({ page }, testInfo) => {
  test.skip(testInfo.project.metadata.role !== 'provider', 'Partner-only screen');
  await openApp(page, 'provider', 'en', { screen: { name: 'provider-detail', bookingId: booking.id } });
  let status = 'confirmed';
  await page.route(`**${apiBase}/provider/bookings/${booking.id}`, route =>
    route.fulfill({ json: { ...booking, status } }));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Accept Request' })).toBeVisible();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  await expect(page.getByText(booking.customer_phone, { exact: true })).toHaveCount(0);
  status = 'assigned';
  await page.reload();
  await expect(page.locator(`a[href="tel:${booking.customer_phone}"]`)).toBeVisible();
});
