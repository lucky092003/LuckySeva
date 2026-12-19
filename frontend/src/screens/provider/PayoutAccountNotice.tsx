import { useTranslation } from '@/i18n/language';
import { CreditCard } from 'lucide-react';
import { Button } from '@/components/ui';

export function PayoutAccountNotice({
  failed,
  onRetry,
  onAdd,
}: {
  failed: boolean;
  onRetry: () => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  if (failed) {
    return (
      <>
        <p role="alert" className="text-sm font-bold text-gray-900 dark:text-gray-100">
          {t("Could not load payout details.")}
        </p>
        <Button onClick={onRetry} className="mt-3 min-h-11">{t("Retry")}</Button>
      </>
    );
  }

  return (
    <>
      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{t("Add where the money goes")}</p>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        {t("A UPI ID or bank account is needed before a withdrawal can be created.")}
      </p>
      <Button onClick={onAdd} variant="outline" className="mt-3 min-h-11 gap-1.5 py-2 text-xs">
        <CreditCard size={13} aria-hidden="true" /> {t("Add payout details")}
      </Button>
    </>
  );
}
