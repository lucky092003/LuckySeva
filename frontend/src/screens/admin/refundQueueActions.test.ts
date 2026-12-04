import { describe, expect, it } from 'vitest';
import { canRejectRefund } from './refundQueueActions';

describe('refund queue rejection', () => {
  it.each([undefined, null, ''])('allows rejection before a gateway refund exists (%s)', (reference) => {
    expect(canRejectRefund({ gateway_refund_id: reference })).toBe(true);
  });

  it('blocks rejection once a gateway refund exists', () => {
    expect(canRejectRefund({ gateway_refund_id: 'rfnd_in_progress' })).toBe(false);
  });
});
