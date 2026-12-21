import { expect, test } from '@playwright/test';

test('a failed provider creation keeps the draft open and allows a keyboard retry', async ({ page }) => {
  let attempts = 0;
  await page.addInitScript(() => {
    localStorage.setItem('luckyseva.adminAuthed', 'true');
    localStorage.setItem('luckyseva_api_token', 'e2e-fixture-session');
    sessionStorage.setItem('luckyseva.e2e.screen-stack', JSON.stringify([{ name: 'admin-providers' }]));
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1') return route.abort();
    if (!url.pathname.startsWith('/__fixture_api__/')) return route.continue();
    if (url.pathname.endsWith('/auth/me')) return route.fulfill({ json: { role: 'admin' } });
    if (url.pathname.endsWith('/admin/professionals') && route.request().method() === 'POST') {
      attempts++;
      if (attempts === 1) return route.fulfill({ status: 503, json: { error: 'Temporarily unavailable' } });
      expect(route.request().postDataJSON()).toMatchObject({ name: 'Fixture Provider', service_area: 'Fixture district' });
      return route.fulfill({ json: { id: 'fixture-provider' } });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Add Provider', exact: true }).click();
  const heading = page.getByRole('heading', { name: 'Add Service Provider' });
  await page.getByLabel('Full name').fill('Fixture Provider');
  await page.getByLabel('Service area').fill('Fixture district');
  const submit = page.getByRole('button', { name: 'Add Provider', exact: true }).last();
  await submit.press('Enter');

  await expect(page.getByRole('alert')).toContainText('Could not add the provider');
  await expect(page.getByLabel('Full name')).toHaveValue('Fixture Provider');
  await expect(page.getByLabel('Service area')).toHaveValue('Fixture district');
  await expect(submit).toBeEnabled();
  await submit.press('Enter');
  await expect(heading).toBeHidden();
  expect(attempts).toBe(2);
});
