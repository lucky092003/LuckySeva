import { useTranslation } from '@/i18n/language';
import { useState } from 'react';
import { Star } from 'lucide-react';

const LABELS = ['Terrible', 'Poor', 'Okay', 'Good', 'Excellent'];

export function ReviewRating({ rating, onChange }: { rating: number; onChange: (rating: number) => void }) {
  const { t } = useTranslation();
  const [hover, setHover] = useState(0);
  const shown = hover || rating;
  return (
    <div role="group" aria-label={t("How was the service?")}>
      <p className="text-center text-sm font-semibold text-gray-900">{t("How was the service?")}</p>
      <div className="mt-4 flex justify-center gap-1 sm:gap-2">
        {LABELS.map((label, index) => {
          const value = index + 1;
          return (
            <button
              key={label}
              type="button"
              aria-label={`Rate ${value} out of 5`}
              aria-pressed={rating === value}
              onMouseEnter={() => setHover(value)}
              onMouseLeave={() => setHover(0)}
              onClick={() => onChange(value)}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700"
            >
              <Star
                size={36}
                aria-hidden="true"
                className={shown >= value ? 'fill-amber-400 text-amber-400' : 'fill-gray-200 text-gray-200 dark:fill-gray-600 dark:text-gray-600'}
              />
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-sm font-semibold text-amber-700 dark:text-amber-300">{LABELS[shown - 1]}</p>
    </div>
  );
}
