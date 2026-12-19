import { useTranslation } from '@/i18n/language';
export function CheckoutQuoteStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  if (!failed) {
    return <p role="status" className="my-2 text-sm text-gray-700 dark:text-gray-200">{t("Updating your total…")}</p>;
  }
  return (
    <div className="my-2 space-y-2">
      <p role="alert" className="text-sm font-semibold text-gray-800 dark:text-gray-100">{t("Could not confirm your total.")}</p>
      <button
        type="button"
        className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
        onClick={onRetry}
      >
        {t("Retry total")}
      </button>
    </div>
  );
}
