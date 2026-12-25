import { expect, test } from '@playwright/test';
import { openApp } from './fixtures';

test('the Partner dashboard follows the visible section order when tabbing', async ({ page }, testInfo) => {
  test.skip(testInfo.project.metadata.role !== 'provider', 'Partner dashboard');
  await openApp(page, 'provider', 'en', { screen: { name: 'provider-home' } });

  const accept = page.getByRole('button', { name: 'Accept', exact: true });
  const activeJob = page.getByRole('button', { name: 'Open job to start journey', exact: true });
  await expect(accept).toBeVisible();
  await expect(activeJob).toBeVisible();

  await accept.focus();
  await page.keyboard.press('Tab');
  await expect(activeJob).toBeFocused();
  await expect(activeJob).toBeInViewport();

  if ((page.viewportSize()?.width ?? 0) < 1024) {
    const requests = await page.getByRole('heading', { name: 'New requests' }).boundingBox();
    const active = await page.getByRole('heading', { name: 'Active jobs' }).boundingBox();
    expect(requests!.y).toBeLessThan(active!.y);
  }
});
