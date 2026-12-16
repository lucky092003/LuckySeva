import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { FavouritesScreen } from './FavouritesScreen';

const state = vi.hoisted(() => ({ favourites: [], loading: false, loadFailed: false, reload: vi.fn() }));
vi.mock('@/hooks', () => ({ useFavourites: () => state }));
vi.mock('@/context/app-context', () => ({ useApp: () => ({ navigate: vi.fn() }) }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

it('offers retry instead of an empty list when favourites fail to load', () => {
  state.loadFailed = true;
  const markup = renderToStaticMarkup(<FavouritesScreen />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load favourites');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('No favourites yet');
});

it('shows the empty state after a successful empty response', () => {
  state.loadFailed = false;
  const markup = renderToStaticMarkup(<FavouritesScreen />);
  expect(markup).toContain('No favourites yet');
  expect(markup).not.toContain('>Retry</button>');
});
