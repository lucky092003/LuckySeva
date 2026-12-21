import { useTranslation } from '@/i18n/language';
import { Check } from 'lucide-react';

const STEPS = ['Professional', 'Date & Time', 'Address', 'Review'];

export function BookingProgress({ step }: { step: number }) {
  const { t } = useTranslation();
  return (
    <ol aria-label={t("Booking progress")} className="grid shrink-0 grid-cols-4 gap-1 border-b border-gray-100 bg-white px-2 py-3 sm:gap-2 sm:px-5 lg:px-6">
      {STEPS.map((label, index) => {
        const number = index + 1;
        const completed = step > number;
        const current = step === number;
        return (
          <li key={label} aria-current={current ? 'step' : undefined} className="flex min-w-0 flex-col items-center gap-1 text-center sm:flex-row sm:justify-center sm:gap-2">
            <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${completed ? 'bg-[var(--ls-primary)] text-[var(--ls-on-primary)]' : current ? 'bg-[var(--ls-text)] text-[var(--ls-surface)]' : 'bg-gray-100 text-gray-600'}`}>
              {completed ? <Check size={12} /> : number}
            </span>
            <span className={`min-w-0 max-w-full [overflow-wrap:anywhere] text-[11px] font-semibold sm:text-xs ${step >= number ? 'text-gray-900' : 'text-gray-600'}`}>{t(label)}</span>
            {completed && <span className="sr-only"> completed</span>}
          </li>
        );
      })}
    </ol>
  );
}
