import { beforeEach, expect, it, vi } from 'vitest';
import { api } from './api';
import { geocodeAddress } from './location';
import { saveCustomerAddress } from './savedAddress';

vi.mock('./api', () => ({ api: { customer: { addAddress: vi.fn() } } }));
vi.mock('./location', () => ({ geocodeAddress: vi.fn() }));

const addAddress = vi.mocked(api.customer.addAddress);
const geocode = vi.mocked(geocodeAddress);
const address = { houseNo: '24 Test Lane', area: 'Test Colony', city: 'Delhi', state: 'Delhi', pincode: '110001' };
const coords = { latitude: 28.63, longitude: 77.22 };

beforeEach(() => vi.resetAllMocks());

it('propagates a failed write and allows the same address to be retried', async () => {
  addAddress.mockRejectedValueOnce(new Error('Unavailable'));
  await expect(saveCustomerAddress('Home', address, coords)).rejects.toThrow('Unavailable');
  await expect(saveCustomerAddress('Home', address, coords)).resolves.toEqual(coords);
  expect(addAddress).toHaveBeenCalledTimes(2);
  expect(addAddress.mock.calls[1]).toEqual(addAddress.mock.calls[0]);
  expect(geocode).not.toHaveBeenCalled();
});

it('saves address text when coordinates are unavailable', async () => {
  geocode.mockResolvedValue(null);
  await expect(saveCustomerAddress(' Work ', address, null)).resolves.toBeNull();
  expect(addAddress).toHaveBeenCalledWith({
    label: 'Work',
    full_address: '24 Test Lane, Test Colony, Delhi, Delhi, 110001',
    latitude: null,
    longitude: null,
  });
});

it('geocodes the edited address when retrying without the old pin', async () => {
  const editedAddress = { ...address, houseNo: '44 Updated Street' };
  const updatedCoords = { latitude: 28.72, longitude: 77.14 };
  addAddress.mockRejectedValueOnce(new Error('Unavailable'));
  geocode.mockResolvedValue(updatedCoords);

  await expect(saveCustomerAddress('Home', address, coords)).rejects.toThrow('Unavailable');
  await expect(saveCustomerAddress('Home', editedAddress, null)).resolves.toEqual(updatedCoords);

  expect(geocode).toHaveBeenCalledExactlyOnceWith(editedAddress);
  expect(addAddress).toHaveBeenLastCalledWith({
    label: 'Home',
    full_address: '44 Updated Street, Test Colony, Delhi, Delhi, 110001',
    ...updatedCoords,
  });
});
