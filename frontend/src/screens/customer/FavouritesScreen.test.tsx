import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { FavouritesScreen } from './FavouritesScreen';

vi.mock('@/context/app-context', () => ({ useApp: () => ({ navigate: vi.fn() }) }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));
vi.mock('@/hooks', () => ({
  useFavourites: () => ({ favourites: [{ id: 'p1', name: 'Sample Partner', skills: [], starting_price: 100 }], loading: false }),
  useProfessional: () => ({}),
}));

it('names the removal control and gives it a 44px touch target', () => {
  const markup = renderToStaticMarkup(<FavouritesScreen />);
  expect(markup).toMatch(/<button[^>]*aria-label="Remove Sample Partner from favourites"[^>]*h-11 w-11/);
});
