import { describe, expect, it } from 'vitest';
import { invoicePaymentCopy } from './invoice';

describe('invoice payment copy', () => {
  it('labels a settled payment as a receipt', () => {
    expect(invoicePaymentCopy('paid')).toEqual({
      receipt: true,
      title: 'PAYMENT RECEIPT',
      totalLabel: 'Total paid',
    });
  });

  it.each(['cash', 'pending', 'cancelled', 'refund_pending', 'refunded', 'partially_refunded'] as const)(
    'labels the %s status as a booking invoice',
    (status) => {
      expect(invoicePaymentCopy(status)).toEqual({
        receipt: false,
        title: 'BOOKING INVOICE',
        totalLabel: 'Booking total',
      });
    },
  );
});
