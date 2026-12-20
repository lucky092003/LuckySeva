import { useTranslation } from '@/i18n/language';
import type { Booking } from '@/types';
import { inr } from '../utils/format';

type Offer = Pick<Booking, 'total_amount' | 'provider_earnings' | 'platform_fee' | 'payment_method' | 'payment_status'>;

export function JobOfferAmounts({ booking }: { booking: Offer }) {
  const { t } = useTranslation();
  const total = Number(booking.total_amount);
  const fee = booking.platform_fee ?? (booking.provider_earnings == null ? null : total - Number(booking.provider_earnings));
  const earnings = booking.provider_earnings ?? (fee == null ? null : total - Number(fee));
  const cashDue = booking.payment_method === 'cash' && booking.payment_status === 'cash';
  const display = (value: number | null) => value == null ? 'Unavailable' : inr(Math.round(Number(value) * 100) / 100);
  return <dl className="mt-3 space-y-1 border-t border-slate-200 pt-2 text-sm dark:border-slate-700">
    <div className="flex justify-between gap-3"><dt>{t('Collect from customer')}</dt><dd>{inr(cashDue ? total : 0)}</dd></div>
    <div className="flex justify-between gap-3"><dt>{t('Platform fee')}</dt><dd>{display(fee)}</dd></div>
    <div className="flex justify-between gap-3 font-bold"><dt>{t('You earn')}</dt><dd>{display(earnings)}</dd></div>
  </dl>;
}
