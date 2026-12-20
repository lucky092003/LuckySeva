import { useTranslation } from '@/i18n/language';
import { Button } from '@/components/ui';

export function BookingListError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 px-4 py-10 text-center">
      <p role="alert" className="font-semibold text-slate-900 dark:text-slate-100">
        {t('Could not load your bookings.')}
      </p>
      <Button className="min-h-11" onClick={onRetry}>{t('Retry')}</Button>
    </div>
  );
}
