import { composeAddress, type AddressParts } from './address';
import { api } from './api';
import { geocodeAddress } from './location';

type Coordinates = { latitude: number; longitude: number };

export async function saveCustomerAddress(label: string, parts: AddressParts, coords: Coordinates | null) {
  const location = coords ?? await geocodeAddress(parts);
  await api.customer.addAddress({
    label: label.trim(),
    full_address: composeAddress(parts),
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
  });
  return location;
}
