import type { LatLngBounds, Map } from 'leaflet';

export function fitLiveMapViewport(
  map: Pick<Map, 'fitBounds' | 'getBounds'>,
  bounds: LatLngBounds,
  firstView: boolean,
) {
  // Leaflet requires an initial view before getBounds() can be called.
  if (firstView) {
    map.fitBounds(bounds.pad(0.35), { animate: false, maxZoom: 16 });
  } else if (!map.getBounds().pad(-0.2).contains(bounds)) {
    map.fitBounds(bounds.pad(0.35), { animate: true });
  }
}
