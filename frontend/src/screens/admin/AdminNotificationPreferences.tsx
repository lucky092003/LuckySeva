export type NotificationPreference = 'notify_email' | 'notify_push';

type Props = {
  emailEnabled: boolean;
  pushEnabled: boolean;
  saving: boolean;
  error: string;
  onToggle: (preference: NotificationPreference) => void;
};

export function AdminNotificationPreferences({ emailEnabled, pushEnabled, saving, error, onToggle }: Props) {
  const rows = [
    { key: 'notify_email', label: 'Email notifications', checked: emailEnabled },
    { key: 'notify_push', label: 'Push notifications', checked: pushEnabled },
  ] as const;

  return (
    <div className="space-y-3">
      {rows.map(({ key, label, checked }) => (
        <div key={key} className="flex items-center justify-between rounded-xl border border-gray-100 px-4 py-2">
          <p className="text-sm font-semibold text-gray-900">{label}</p>
          <button
            type="button"
            role="switch"
            aria-label={label}
            aria-checked={checked}
            disabled={saving}
            onClick={() => onToggle(key)}
            className="relative flex min-h-11 w-12 shrink-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60"
          >
            <span aria-hidden="true" className={`relative h-6 w-12 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-gray-300'}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[26px]' : 'left-0.5'}`} />
            </span>
          </button>
        </div>
      ))}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  );
}
