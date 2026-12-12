import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminNotificationPreferences } from './AdminNotificationPreferences';

it('preserves the confirmed switch states and announces a failed save', () => {
  const markup = renderToStaticMarkup(
    <AdminNotificationPreferences emailEnabled pushEnabled={false} saving={false} error="Could not save." onToggle={vi.fn()} />,
  );
  expect(markup).toContain('role="switch" aria-label="Email notifications" aria-checked="true"');
  expect(markup).toContain('role="switch" aria-label="Push notifications" aria-checked="false"');
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not save.');
});

it('disables both switches while a write is in flight', () => {
  const markup = renderToStaticMarkup(
    <AdminNotificationPreferences emailEnabled pushEnabled={false} saving error="" onToggle={vi.fn()} />,
  );
  expect(markup.match(/ disabled=""/g)).toHaveLength(2);
  expect(markup).not.toContain('role="alert"');
});
