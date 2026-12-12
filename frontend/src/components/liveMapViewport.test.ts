import type { LatLngBounds } from 'leaflet';
import { expect, it, vi } from 'vitest';
import { fitLiveMapViewport } from './liveMapViewport';

function viewport() {
  const padded = { contains: vi.fn() };
  const pad = vi.fn().mockReturnValue(padded);
  const bounds = { pad } as unknown as LatLngBounds;
  return { bounds, pad, padded };
}

it('sets the first viewport before reading map bounds and caps the initial zoom', () => {
  const { bounds, padded } = viewport();
  const map = {
    fitBounds: vi.fn(),
    getBounds: vi.fn(() => { throw new Error('Set map center and zoom first.'); }),
  };

  fitLiveMapViewport(map, bounds, true);

  expect(map.getBounds).not.toHaveBeenCalled();
  expect(map.fitBounds).toHaveBeenCalledWith(padded, { animate: false, maxZoom: 16 });
});

it('refits only when an updated marker leaves the visible inset', () => {
  const { bounds, padded } = viewport();
  const visible = viewport();
  const map = { fitBounds: vi.fn(), getBounds: vi.fn(() => visible.bounds) };

  visible.padded.contains.mockReturnValueOnce(true).mockReturnValueOnce(false);
  fitLiveMapViewport(map, bounds, false);
  expect(map.fitBounds).not.toHaveBeenCalled();

  fitLiveMapViewport(map, bounds, false);
  expect(map.fitBounds).toHaveBeenCalledWith(padded, { animate: true });
});
