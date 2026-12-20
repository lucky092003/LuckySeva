import { useTranslation } from '@/i18n/language';
export const NotificationLoadError = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation();
  return (
  <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-8 text-center">
    <p role="alert" className="text-sm font-semibold text-gray-800 dark:text-gray-100">
      {t('Could not load notifications.')}
    </p>
    <button
      type="button"
      onClick={onRetry}
      className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
    >
      {t("Retry")}
    </button>
  </div>
);
};
