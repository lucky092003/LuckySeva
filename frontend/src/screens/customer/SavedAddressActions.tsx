import { useTranslation } from '@/i18n/language';
import type { AddressRow } from '@/types';

export type AddressAction = 'remove' | 'set-default';

export const SavedAddressActions = ({
  address, pending, failure, onAction,
}: {
  address: Pick<AddressRow, 'label' | 'is_default'>;
  pending: boolean;
  failure?: AddressAction;
  onAction: (action: AddressAction) => void;
}) => {
  const { t } = useTranslation();
  return (
  <>
    <div className="mt-1 flex flex-wrap items-center gap-x-3">
      {!address.is_default && (
        <button
          type="button"
          aria-label={`Set as default for ${address.label}`}
          aria-disabled={pending}
          onClick={() => onAction('set-default')}
          className="min-h-11 min-w-11 rounded text-left text-xs font-semibold text-emerald-700 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 aria-disabled:opacity-60 dark:text-emerald-300 dark:hover:text-emerald-200"
        >
          {t("Set as default")}
        </button>
      )}
      <button
        type="button"
        aria-label={`Remove ${address.label}`}
        aria-disabled={pending}
        onClick={() => onAction('remove')}
        className="min-h-11 min-w-11 rounded text-left text-xs font-semibold text-red-700 hover:text-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 aria-disabled:opacity-60 dark:text-red-300 dark:hover:text-red-200"
      >
        {t("Remove")}
      </button>
    </div>
    {failure && (
      <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
        {failure === 'remove'
          ? `Could not remove ${address.label}. Please try again.`
          : `Could not set ${address.label} as your default address. Please try again.`}
      </p>
    )}
  </>
);
};
