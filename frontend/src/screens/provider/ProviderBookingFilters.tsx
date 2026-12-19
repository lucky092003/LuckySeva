import { useTranslation } from '@/i18n/language';
const filters = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
] as const;

export type ProviderBookingFilter = (typeof filters)[number]['key'];

export function ProviderBookingFilters({
  selected, onChange,
}: {
  selected: ProviderBookingFilter;
  onChange: (filter: ProviderBookingFilter) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="shrink-0 border-b border-gray-100 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900 lg:px-[25px]">
      <div role="group" aria-label={t("Booking status")} className="grid grid-cols-4 gap-1 lg:inline-flex lg:rounded-xl lg:bg-gray-100 lg:p-1 dark:lg:bg-gray-800">
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={selected === key}
            onClick={() => onChange(key)}
            className={`min-h-11 min-w-0 break-words rounded-lg px-1 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 lg:px-4 ${selected === key
              ? 'bg-emerald-50 text-emerald-700 lg:bg-white lg:shadow-sm dark:bg-emerald-950/40 dark:text-emerald-400 dark:lg:bg-gray-900'
              : 'text-slate-600 hover:text-gray-900 dark:text-slate-400 dark:hover:text-slate-200'}`}
          >
            {t(label)}
          </button>
        ))}
      </div>
    </div>
  );
}
