import type { Screen } from '@/context/app-context';

export function activeDestination(name: Screen['name']) {
  switch (name) {
    case 'category':
    case 'service':
    case 'professional':
    case 'professionals':
    case 'booking':
    case 'payment':
      return 'services';
    case 'tracking':
    case 'booking-success':
    case 'reviews':
      return 'bookings';
    case 'provider-detail':
      return 'provider-home';
    case 'addresses':
    case 'favourites':
    case 'refunds':
      return 'profile';
    default:
      return name;
  }
}
