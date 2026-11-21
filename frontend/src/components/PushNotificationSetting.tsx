import { useState } from 'react';
import { api } from '@/services/api';
import { disablePush, enablePush, pushEnabled, registerPush } from '@/services/push';

export function PushNotificationSetting({ role }: { role: 'customer' | 'provider' }) {
  const [enabled, setEnabled] = useState(() => pushEnabled(role));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function toggle() {
    setBusy(true);
    setMessage('');
    try {
      if (enabled) {
        await disablePush(role);
        setEnabled(false);
      } else {
        enablePush(role);
        setEnabled(true);
        const registered = await registerPush(role, ({ token, platform }) => api[role].deviceToken(token, platform));
        if (!registered) setMessage('Push could not start. Check your notification permissions and connection.');
      }
    } catch {
      setMessage('Could not change push notifications. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Push notifications</p>
        <button
          type="button"
          role="switch"
          aria-label="Push notifications"
          aria-checked={enabled}
          disabled={busy}
          onClick={toggle}
          className={`relative h-7 w-12 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-60 ${enabled ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-700'}`}
        >
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${enabled ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>
      {message && <p role="status" className="mt-2 text-xs text-gray-600 dark:text-gray-300">{message}</p>}
    </div>
  );
}
