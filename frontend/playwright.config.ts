import { defineConfig } from '@playwright/test';

const roles = [
  { role: 'customer', port: 4517 },
  { role: 'provider', port: 4518 },
] as const;

const viewports = [
  { name: 'mobile', width: 320, height: 800 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'compact-laptop', width: 1024, height: 768 },
  { name: 'laptop', width: 1366, height: 900 },
];

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { channel: process.env.PLAYWRIGHT_CHANNEL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [...roles.flatMap(({ role, port }) => viewports.map(({ name, width, height }) => ({
    name: `${role}-${name}`,
    testIgnore: ['**/admin-provider-create.spec.ts', '**/admin-logout.spec.ts'],
    metadata: { role },
    grepInvert: [
      new RegExp('responsive.spec.ts ' + (role === 'customer' ? 'provider' : 'customer') + ' '),
      ...(name === 'phone' ? [] : [/landscape navigation/]),
      ...(name === 'laptop' ? [] : [/primary navigation stays operable|large desktop dashboard/]),
    ],
    use: { baseURL: `http://127.0.0.1:${port}`, viewport: { width, height }, hasTouch: width < 1024 },
  }))), ...viewports.filter(({ name }) => ['mobile', 'tablet', 'laptop'].includes(name)).map(({ name, width, height }) => ({
    name: `admin-${name}`,
    testMatch: ['**/admin-provider-create.spec.ts', '**/admin-logout.spec.ts'],
    use: { baseURL: 'http://127.0.0.1:4519', viewport: { width, height } },
  }))],
  webServer: [...roles, { role: 'admin', port: 4519 }].map(({ role, port }) => ({
    command: `node e2e/serve.mjs ${port}`,
    env: {
      VITE_APP_ROLE: role,
      VITE_API_URL: `http://127.0.0.1:${port}/__fixture_api__`,
      VITE_PHONE_MOCKUP: 'false',
    },
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 120000,
  })),
});
