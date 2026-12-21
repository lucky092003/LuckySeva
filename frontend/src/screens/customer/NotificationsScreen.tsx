import { useTranslation } from '@/i18n/language';
import * as Icons from 'lucide-react';
import { useApp } from '@/context/app-context';
import { useNotifications } from '@/hooks';
import { api } from '@/services/api';
import { TopBar } from '@/components/PhoneShell';
import { NotificationLoadError } from '@/components/NotificationLoadError';
import { TYPE_ICON, TYPE_TONE } from '@/components/notificationTheme';
import { Card, Spinner } from '@/components/ui';
import { timeAgo } from '@/utils/format';
import type { Notification } from '@/types';

export const NotificationsScreen = () => {
  const { t, language } = useTranslation();
  const { navigate, role } = useApp();
  const { notifications, unread: unreadCount, loading, loadFailed, marking, markAllFailed, markAllRead, reload } = useNotifications(null);

  const open = async (n: Notification) => {
    if (!n.read) {
      await (role === 'provider'
        ? api.provider.markNotificationRead(n.id)
        : api.customer.markNotificationRead(n.id)
      ).catch(() => {});
      // Silent: the row keeps its place, only the unread dot drops.
      reload(true);
    }
    if (n.booking_id) {
      navigate(
        role === 'provider'
          ? { name: 'provider-detail', bookingId: n.booking_id }
          : { name: 'tracking', bookingId: n.booking_id }
      );
    } else if (role !== 'provider' && n.type === 'review') {
      navigate({ name: 'bookings' });
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <TopBar
        title={t("Notifications")}
        right={
          unreadCount > 0 ? (
            <button
              onClick={markAllRead}
              disabled={marking}
              className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-600 transition-colors hover:bg-emerald-100 disabled:opacity-60"
            >
              {marking ? <Icons.Loader2 size={12} className="animate-spin" /> : <Icons.CheckCheck size={13} />}
              {t("Mark all read")}
            </button>
          ) : undefined
        }
      />
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar px-4 lg:px-6 py-3">
        {markAllFailed && (
          <p role="alert" className="mb-3 text-sm text-red-700 dark:text-red-300">
            {t('Could not mark notifications as read. Try again.')}
          </p>
        )}
        {loading ? (
          <Spinner className="py-16" />
        ) : loadFailed ? (
          <NotificationLoadError onRetry={() => reload()} />
        ) : notifications.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <Icons.Bell size={28} />
            </div>
            <p className="text-sm font-semibold text-gray-800">{t("No notifications")}</p>
            <p className="text-xs text-gray-500">{t("You're all caught up!")}</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 md:items-start">
            {notifications.map((n) => {
              const Icon = TYPE_ICON[n.type] || TYPE_ICON.bell;
              const toneColor = TYPE_TONE[n.type] || TYPE_TONE.booking;
              return (
                <Card key={n.id} onClick={() => open(n)} className={`flex gap-3 p-3.5 ${!n.read ? 'border-emerald-100 bg-emerald-50/30' : ''}`}>
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneColor}`}>
                    <Icon size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-gray-900">{n.title}</p>
                      {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-gray-600">{n.message}</p>
                    <p className="mt-1.5 text-xs font-medium text-[var(--ls-muted)]">{timeAgo(n.created_at, language)}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
