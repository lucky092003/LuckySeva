import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { LanguageContext } from '@/i18n/language';
import { TrackingHelpButton } from './TrackingScreen';

vi.mock('@/components/LiveMap', () => ({ LiveMap: () => null }));

it('shows a named support action with a mobile-size touch target', () => {
  const markup = renderToStaticMarkup(<TrackingHelpButton onHelp={() => {}} />);
  expect(markup).toMatch(/<button type="button"[^>]*min-h-11 min-w-11/);
  expect(markup).toContain('Get booking help');
  expect(markup).not.toContain('tel:');
});

it('offers the same named action in Hindi', () => {
  const markup = renderToStaticMarkup(
    <LanguageContext.Provider value={{ language: 'hi', setLanguage: () => {} }}>
      <TrackingHelpButton onHelp={() => {}} />
    </LanguageContext.Provider>,
  );
  expect(markup).toContain('बुकिंग में मदद लें');
});
