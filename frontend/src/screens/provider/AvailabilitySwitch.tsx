import { useState } from 'react';
import { useTranslation } from '@/i18n/language';
import { api } from '@/services/api';

type Props = {
  providerId: string;
  available: boolean;
  confirmAvailability: (id: string, available: boolean) => void;
};

export function AvailabilitySwitch({ providerId, available, confirmAvailability }: Props) {
  const { t } = useTranslation();
  const [updatingAvail, setUpdatingAvail] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');

  const toggleAvailability = async () => {
    if (updatingAvail) return;
    setUpdatingAvail(true);
    setAvailabilityError('');
    try {
      const updated = await api.provider.setAcceptingJobs(available !== true);
      confirmAvailability(providerId, updated.accepting_jobs);
    } catch {
      setAvailabilityError('Could not confirm availability. Try again.');
    } finally {
      setUpdatingAvail(false);
    }
  };

  return (
    <div className="flex max-w-full flex-col items-end">
      <button
        type="button"
        role="switch"
        onClick={toggleAvailability}
        disabled={updatingAvail}
        aria-label={t("Accept new booking requests")}
        aria-checked={available}
        className="flex h-11 w-12 shrink-0 items-center rounded-full disabled:opacity-60"
      >
        <span aria-hidden="true" className={`relative h-7 w-12 rounded-full transition-colors ${available ? 'bg-[#006747] dark:bg-emerald-600' : 'bg-slate-500'}`}>
          <span className={`absolute top-0.5 size-6 rounded-full bg-emerald-50 shadow transition-[left] ${available ? 'left-[22px]' : 'left-0.5'}`} />
        </span>
      </button>
      {availabilityError && <p role="alert" className="max-w-48 text-sm text-red-800 dark:text-red-300">{t(availabilityError)}</p>}
    </div>
  );
}
