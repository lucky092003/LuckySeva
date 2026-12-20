import type { BookingStatus } from '@/types';

const filters = ['all', 'confirmed', 'assigned', 'on_the_way', 'started', 'completed', 'cancelled'] as const;

export type AdminBookingFilter = BookingStatus | 'all';

export function AdminBookingFilters({
  selected,
  onChange,
}: {
  selected: AdminBookingFilter;
  onChange: (filter: AdminBookingFilter) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Booking status">
      {filters.map((filter) => (
        <button
          key={filter}
          type="button"
          aria-pressed={selected === filter}
          onClick={() => onChange(filter)}
          className={`min-h-11 min-w-11 rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${selected === filter
            ? 'bg-emerald-700 text-white dark:bg-emerald-400 dark:text-emerald-950'
            : 'bg-white text-gray-600 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'}`}
        >
          {filter.replace(/_/g, ' ')}
        </button>
      ))}
    </div>
  );
}
