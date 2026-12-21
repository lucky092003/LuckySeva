import { expect, test } from '@playwright/test';
import { apiBase, booking, openApp } from './fixtures';

const syntheticInvoice = { ...booking, status: 'completed', payment_status: 'paid' };
const screen = { name: 'invoice', bookingId: booking.id } as const;

test('a temporary invoice failure can be retried from the same screen', async ({ page }, testInfo) => {
  const role = testInfo.project.metadata.role;
  await openApp(page, role, 'en', { screen });
  // Let the initial invoice finish before intercepting the reload.
  await expect(page.getByText(booking.service_name, { exact: true })).toBeVisible();

  let reads = 0;
  await page.route(`**${apiBase}/${role}/bookings/${booking.id}`, route => ++reads === 1
    ? route.fulfill({ status: 503, json: { error: 'Temporary fixture outage' } })
    : route.fulfill({ json: syntheticInvoice }));
  await page.reload();

  await expect(page.getByRole('alert')).toBeVisible();
  const retry = page.getByRole('button', { name: 'Retry', exact: true });
  await expect(retry).toBeVisible();
  await expect(retry).toBeInViewport();
  expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await retry.press('Enter');
  await expect(page.getByText(booking.service_name, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print / Save PDF', exact: true })).toBeVisible();
  expect(reads).toBe(2);
});

test('an unavailable invoice offers navigation back', async ({ page }, testInfo) => {
  const role = testInfo.project.metadata.role;
  await openApp(page, role, 'en', { screen });
  await page.route(`**${apiBase}/${role}/bookings/${booking.id}`, route =>
    route.fulfill({ status: 404, json: { error: 'Invoice unavailable' } }));
  await page.reload();

  await expect(page.getByText('Invoice not found', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Go back', exact: true }).press('Enter');
  await expect(page.getByText('Invoice not found', { exact: true })).toHaveCount(0);
});
