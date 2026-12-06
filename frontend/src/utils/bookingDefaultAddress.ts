import { splitAddress } from '@/services/address';
import type { AddressRow } from '@/types';

export function bookingDefaultAddress(
  addresses: AddressRow[],
  addressChosen: boolean,
  coveragePincode?: string,
) {
  if (addressChosen) return undefined;
  const savedDefault = addresses.find((address) => address.is_default);
  if (!savedDefault || (coveragePincode && splitAddress(savedDefault.full_address).pincode !== coveragePincode)) {
    return undefined;
  }
  return savedDefault;
}
