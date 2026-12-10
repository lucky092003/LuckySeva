import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';

afterEach(() => vi.unstubAllGlobals());

it.each([true, false])('names and describes the dialog when native support is %s', (native) => {
  vi.stubGlobal('HTMLDialogElement', native ? { prototype: { showModal: vi.fn() } } : undefined);
  const html = renderToStaticMarkup(
    <ConfirmDialog open title="Cancel this booking?" message="This visit will be cancelled." onCancel={vi.fn()} onConfirm={vi.fn()} />,
  );
  const titleId = html.match(/<h2 id="([^"]+)"/)?.[1];
  const messageId = html.match(/<p id="([^"]+)"/)?.[1];

  expect(html).toContain(native ? '<dialog ' : 'role="dialog"');
  expect(titleId).toBeTruthy();
  expect(messageId).toBeTruthy();
  expect(html).toContain(`aria-labelledby="${titleId}"`);
  expect(html).toContain(`aria-describedby="${messageId}"`);
});
