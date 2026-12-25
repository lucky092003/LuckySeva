import { Skeleton } from "@/components/Skeleton";
import { useTranslation } from '@/i18n/language';
import { useEffect, useState } from 'react';
import { CalendarDays, ChevronRight, Headphones } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { Badge, Card } from '@/components/ui';
import { api } from '@/services/api';
import { fetchCurrentLocation } from '@/services/location';
import { formatRelativeDay } from '@/utils/format';
import type { Booking } from '@/types';
import { HomeHero } from './HomeHero';
import { HomeCatalog } from './HomeCatalog';

const railLink = 'flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-[var(--ls-primary)] hover:underline';

function BookingRow({ booking, upcoming = false }: { booking: Booking; upcoming?: boolean }) {
  const { t, language } = useTranslation();
  const { navigate } = useApp();
  const tone = booking.status === 'cancelled' ? 'danger' : booking.status === 'completed' ? 'success' : 'info';

  return (
    <button
      type="button"
      onClick={() => navigate({ name: 'tracking', bookingId: booking.id })}
      className="flex w-full items-start gap-3 rounded-xl border border-[var(--ls-border)] bg-[var(--ls-tint)] p-3 text-start transition-colors hover:border-[var(--ls-primary)]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--ls-surface)] text-[var(--ls-primary)]">
        <CalendarDays size={19} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 space-y-1 lg:space-y-1.5">
        <span className="block wrap-anywhere text-sm font-bold">{t(booking.service_name)}</span>
        <span className="block wrap-anywhere text-xs text-[var(--ls-muted)]">
          {[formatRelativeDay(booking.scheduled_date, language), booking.scheduled_time, booking.professional_name].filter(Boolean).join(' · ')}
        </span>
        <Badge tone={tone} className="capitalize">{t(booking.status.replace(/_/g, ' '))}</Badge>
        {upcoming && (
          <span className="mt-3 hidden min-h-11 items-center justify-center rounded-xl bg-[var(--ls-primary)] px-3 text-sm font-bold text-[var(--ls-on-primary)] lg:flex">
            {t('View booking')}
          </span>
        )}
      </span>
      <ChevronRight size={16} className="mt-1 shrink-0 text-[var(--ls-muted)]" aria-hidden="true" />
    </button>
  );
}

export const HomeScreen = () => {
  const { t } = useTranslation();
  const { navigate, customer, setCustomer } = useApp();
  const [locating, setLocating] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.customer.bookings()
      .then(rows => {
        if (!current) return;
        setBookings(rows || []);
        setStatus('ready');
      })
      .catch(() => { if (current) setStatus('error'); });
    return () => { current = false; };
  }, [attempt]);

  const active = bookings.find(b => b.status === 'started' || b.status === 'on_the_way')
    ?? bookings.filter(b => b.status === 'assigned' || b.status === 'confirmed')
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];
  const recent = bookings.filter(b => b.id !== active?.id).slice(0, 2);

  const handleLocationTap = async () => {
    if (customer?.location) {
      navigate({ name: 'addresses' });
      return;
    }
    setLocating(true);
    try {
      const loc = await fetchCurrentLocation();
      if (customer?.phone) {
        await api.customer.updateProfile({ location: loc.address }).catch(() => {});
      }
      if (customer) setCustomer({ ...customer, location: loc.address });
      navigate({ name: 'addresses', detected: loc.address });
    } catch {
      navigate({ name: 'addresses' });
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto bg-[var(--ls-canvas)] text-[var(--ls-text)] [&_button]:cursor-pointer [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[var(--ls-primary)]">
      <div className="mx-auto max-w-[1600px] space-y-3 px-4 pb-24 pt-2 sm:space-y-6 sm:px-6 sm:pt-6">
        <HomeHero locating={locating} onLocationClick={handleLocationTap} />
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,30%)] lg:grid-rows-[auto_1fr] lg:gap-6">
          <section aria-labelledby="home-upcoming" className={`min-w-0 lg:col-start-2 lg:row-start-1 ${status === "ready" && !active ? "hidden lg:block" : ""}`}>
            <div className="lg:space-y-3 lg:rounded-2xl lg:border lg:border-[var(--ls-border)] lg:bg-[var(--ls-surface)] lg:p-4">
              <div className="hidden flex-wrap items-center justify-between gap-x-3 lg:flex">
                <h2 id="home-upcoming" className="text-base font-bold">{t('Upcoming booking')}</h2>
                <button type="button" className={railLink} onClick={() => navigate({ name: 'bookings' })}>
                  {t('My bookings')} <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
              {status === 'loading' && <Skeleton />}
              {status === 'error' && (
                <div className="space-y-1">
                  <p role="alert" className="text-sm">{t('Couldn’t load bookings.')}</p>
                  <button type="button" className={railLink} onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }}>
                    {t('Retry loading bookings')}
                  </button>
                </div>
              )}
              {active && <BookingRow upcoming booking={active} />}
              {status === 'ready' && !active && <p className="text-sm text-[var(--ls-muted)]">{t('No upcoming bookings')}</p>}
            </div>
          </section>

          <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:space-y-6">
            <HomeCatalog />
          </div>

          <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-start-2">
            {recent.length > 0 && (
              <section aria-labelledby="home-recent">
                <Card className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <h2 id="home-recent" className="text-base font-bold">{t('Recent bookings')}</h2>
                    <button type="button" className={railLink} onClick={() => navigate({ name: 'bookings' })}>{t('See all')}</button>
                  </div>
                  {recent.map(booking => <BookingRow key={booking.id} booking={booking} />)}
                </Card>
              </section>
            )}
            <Card onClick={() => navigate({ name: 'help' })} className="p-4">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Headphones size={18} className="text-[var(--ls-primary)]" aria-hidden="true" />
                <span className="flex-1">{t('Help & support')}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </span>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};
