import { useTranslation } from '@/i18n/language';
import type { Booking } from '@/types';
import { inr } from '../utils/format';

type Offer = Pick<Booking, 'total_amount' | 'provider_earnings' | 'platform_fee' | 'payment_method' | 'payment_status'>;

export function JobOfferAmounts({ booking, inline = false }: { booking: Offer; inline?: boolean }) {
  const { t } = useTranslation();
  const total = Number(booking.total_amount);
  const fee = booking.platform_fee ?? (booking.provider_earnings == null ? null : total - Number(booking.provider_earnings));
  const earnings = booking.provider_earnings ?? (fee == null ? null : total - Number(fee));
  const cashDue = booking.payment_method === 'cash' && booking.payment_status === 'cash';
  const display = (value: number | null) => value == null ? t('Unavailable') : inr(Math.round(Number(value) * 100) / 100);
  const line = inline
    ? 'flex flex-wrap items-baseline justify-between gap-x-3 @lg:flex-col @lg:gap-1 @lg:px-4'
    : 'flex flex-wrap items-baseline justify-between gap-x-3';
  const breakdown = `${line} [&_dd]:font-bold [&_dd]:text-[var(--ls-text)] ${inline ? '@lg:[&_dd]:text-lg' : '[&_dd]:text-base'}`;
  return (
    <dl className={`text-sm tabular-nums text-[var(--ls-muted)] ${inline
      ? 'grid gap-y-1 rounded-xl bg-[var(--ls-canvas)] px-3 py-3 @lg:grid-cols-[1.3fr_1fr_1fr] @lg:divide-x @lg:divide-[var(--ls-border)] @lg:px-0'
      : 'mt-4 space-y-3 border-t border-[var(--ls-border)] pt-4'}`}>
      <div className={breakdown}><dt>{t('Collect from customer')}</dt><dd>{inr(cashDue ? total : 0)}</dd></div>
      <div className={breakdown}><dt>{t('Platform fee')}</dt><dd>{display(fee)}</dd></div>
      <div className={`${line} font-bold text-[var(--ls-primary)] ${inline
        ? '@lg:[&_dd]:text-xl'
        : 'rounded-xl bg-[var(--ls-tint)] px-4 py-3 [&_dd]:text-2xl'}`}>
        <dt>{t('You earn')}</dt><dd>{display(earnings)}</dd>
      </div>
    </dl>
  );
}
