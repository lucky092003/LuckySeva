import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';

it('names the native dialog and associates its explanatory text', () => {
  const html = renderToStaticMarkup(
    <ConfirmDialog open title="Cancel this booking?" message="This visit will be cancelled." onCancel={vi.fn()} onConfirm={vi.fn()} />,
  );
  const titleId = html.match(/<h2 id="([^"]+)"/)?.[1];
  const messageId = html.match(/<p id="([^"]+)"/)?.[1];

  expect(html).toContain('<dialog ');
  expect(titleId).toBeTruthy();
  expect(messageId).toBeTruthy();
  expect(html).toContain(`aria-labelledby="${titleId}"`);
  expect(html).toContain(`aria-describedby="${messageId}"`);
});
