import type { Refund } from '@/types';

export function canRejectRefund(refund: Pick<Refund, 'gateway_refund_id'>) {
  return !refund.gateway_refund_id;
}
