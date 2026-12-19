import { useTranslation } from '@/i18n/language';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui';

export function ProviderBookingLoadError({ unavailable, onRetry, onBack }: {
  unavailable: boolean;
  onRetry: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <AlertCircle size={40} aria-hidden="true" className="text-gray-300 dark:text-gray-600" />
      <div role="alert" className="space-y-2">
        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
          {unavailable ? 'Request unavailable' : 'Could not load booking details'}
        </p>
        <p className="max-w-sm text-sm leading-relaxed text-gray-600 dark:text-gray-400">
          {unavailable
            ? 'This request may have been accepted by another provider or cancelled by the customer.'
            : t("Check your connection and try again.")}
        </p>
      </div>
      {!unavailable && <Button className="min-h-11" onClick={onRetry}>{t("Retry")}</Button>}
      <Button variant="outline" className="min-h-11" onClick={onBack}>{t("Go back")}</Button>
    </div>
  );
}
