import { useTranslation } from '@/i18n/language';
import * as Icons from 'lucide-react';
import { useState } from 'react';
import { useApp } from '@/context/app-context';
import { useProviderBookings, useProfessionalWithFallback } from '@/hooks';
import { TopBar } from '@/components/PhoneShell';
import { BookingListError } from '@/components/BookingListError';
import { Card, Spinner, EmptyState, Badge } from '@/components/ui';
import { inr, formatRelativeDay, formatDate } from '@/utils/format';
import type { Booking, BookingStatus } from '@/types';
import { ProviderBookingFilters, type ProviderBookingFilter } from './ProviderBookingFilters';

export const ProviderBookingsScreen = () => {
  const { t } = useTranslation();
  const { navigate, providerId } = useApp();
  const [tab, setTab] = useState<ProviderBookingFilter>('upcoming');
  const { professional } = useProfessionalWithFallback(providerId);

  const { bookings, loading, loadFailed, reload } = useProviderBookings(professional?.id || null);

  const shown =
    tab === 'upcoming'
      ? bookings.filter((b) => b.status !== 'completed' && b.status !== 'cancelled')
      : tab === 'all' ? bookings : bookings.filter((b) => b.status === tab);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-950">
      <div className="lg:hidden"><TopBar title={t("My Bookings")} showBack={false} /></div>
      <div className="hidden shrink-0 border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 lg:block">
        <div className="flex w-full items-center justify-between gap-6 px-6 py-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700 dark:text-emerald-400">{t("Partner Workspace")}</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-950 dark:text-gray-50 lg:text-3xl">{t("Your Bookings")}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t("Keep track of upcoming work and completed services.")}</p>
          </div>
          {professional && <span className="max-w-[36%] wrap-anywhere rounded-full border border-[var(--ls-border)] bg-[var(--ls-tint)] px-3 py-2 text-xs font-semibold text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">{professional.name}</span>}
        </div>
      </div>
      <ProviderBookingFilters selected={tab} onChange={setTab} />
      <div className="no-scrollbar flex flex-1 flex-col overflow-y-auto px-4 py-4 lg:px-6 lg:py-7">
        <div className="w-full">
        {loading ? (
          <Spinner className="py-16" />
        ) : loadFailed ? (
          <BookingListError onRetry={reload} />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<Icons.CalendarCheck size={28} />}
            title={t(tab === 'upcoming' ? 'No upcoming bookings' : 'No bookings')}
            subtitle={t(tab === 'upcoming' ? 'Accepted jobs will appear here.' : 'Your bookings will appear here.')}
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((b) => (
              <BookingRow key={b.id} booking={b} onClick={() => navigate({ name: 'provider-detail', bookingId: b.id })} />
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

const BookingRow = ({ booking, onClick }: { booking: Booking; onClick: () => void }) => {
  const { t, language } = useTranslation();
  const tone: Record<BookingStatus, 'success' | 'warning' | 'info' | 'neutral'> = {
    confirmed: 'info', assigned: 'info', on_the_way: 'warning', started: 'warning', completed: 'success', cancelled: 'neutral',
  };
  const label: Record<BookingStatus, string> = {
    confirmed: 'New', assigned: 'Assigned', on_the_way: 'On the way', started: 'Active', completed: 'Done', cancelled: 'Cancelled',
  };
  return (
    <Card onClick={onClick} className="group flex min-w-0 flex-col p-4 text-left transition-shadow hover:shadow-md sm:p-5">
      <div className="flex w-full flex-wrap items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ls-tint)] text-[var(--ls-primary)]">
          <Icons.BriefcaseBusiness size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="wrap-anywhere text-base font-bold text-gray-900 dark:text-gray-100">{t(booking.service_name)}</p>
          <p className="mt-1 wrap-anywhere text-sm text-[var(--ls-muted)]">{booking.customer_name}</p>
        </div>
        <Badge tone={tone[booking.status]}>{t(label[booking.status])}</Badge>
      </div>
      <div className="my-4 flex w-full flex-wrap items-center gap-3 rounded-xl bg-[var(--ls-canvas)] px-3 py-2.5 text-sm text-[var(--ls-muted)]">
        <span className="flex items-center gap-1"><Icons.Calendar size={15} aria-hidden="true" />{formatRelativeDay(booking.scheduled_date, language)}</span>
        <span className="flex items-center gap-1"><Icons.Clock size={15} aria-hidden="true" />{booking.scheduled_time}</span>
      </div>
      <div className="mt-auto flex w-full flex-wrap items-center justify-between gap-2 border-t border-[var(--ls-border)] pt-3">
        <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(booking.scheduled_date, language)}</span>
        <span className="text-lg font-extrabold tabular-nums text-[var(--ls-primary)]">{inr(booking.provider_earnings ?? booking.total_amount)}</span>
      </div>
    </Card>
  );
};
