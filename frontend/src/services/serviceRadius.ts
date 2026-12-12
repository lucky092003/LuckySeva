import { api } from './api';

export async function saveServiceRadius(value: string): Promise<number> {
  if (!/^\d{1,3}$/.test(value) || Number(value) === 0) {
    throw new RangeError('Service radius must be between 1 and 999 km.');
  }
  const updated = await api.provider.updateMe({ service_radius_km: Number(value) });
  return updated.service_radius_km;
}
