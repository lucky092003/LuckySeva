import { useTranslation } from '@/i18n/language';
import { Button } from '@/components/ui';

export function EarningsHistoryError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 py-4">
      <p role="alert" className="text-sm font-medium text-gray-700 dark:text-gray-200">
        {t("Could not load completed jobs and earnings.")}
      </p>
      <Button className="min-h-11" onClick={onRetry}>{t("Retry earnings history")}</Button>
    </div>
  );
}
