import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminNotificationBell } from './AdminScreens';

vi.mock('@/context/app-context', () => ({ useApp: () => ({ navigate: vi.fn() }) }));

it('gives the notifications toggle a name and announces that the panel starts closed', () => {
  const markup = renderToStaticMarkup(<AdminNotificationBell />);

  expect(markup).toContain('aria-label="Notifications"');
  expect(markup).toContain('aria-expanded="false"');
});
