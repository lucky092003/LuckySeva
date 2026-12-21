import { AssistantLauncher } from '@/components/AssistantLauncher';
import { isNative } from '@/utils/native';
import { BookingListError } from '@/components/BookingListError';
import { AvailabilitySwitch } from './AvailabilitySwitch';
import { useTranslation } from '@/i18n/language';
import { ProviderRequestsLoadError } from './ProviderRequestsLoadError';
import { JobOfferAmounts } from '@/components/JobOfferAmounts';
import * as Icons from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '@/context/app-context';
import { useProfessionalWithFallback, useUnreadNotifications } from '@/hooks';
import { api } from '@/services/api';
import { TopBar } from '@/components/PhoneShell';
import { Avatar, Card, Button, EmptyState, Spinner } from '@/components/ui';
import { serviceImage } from '@/utils/service-images';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { inr, formatRelativeDay, slugToLabel } from '@/utils/format';
import { haversineKm } from '@/services/location';
import { isVerified, kycStatus, KYC_STATUS_LABEL } from '@/utils/kyc';
import type { Booking } from '@/types';

const MINUTE_MS = 60000;

const isToday = (d: string) => {
  const date = new Date(d + 'T00:00:00');
  const now = new Date();
  return date.toDateString() === now.toDateString();
};

const inLastSevenDays = (d: string) =>
  new Date(d + 'T00:00:00').getTime() >= Date.now() - 7 * 24 * 60 * 60 * 1000;


const SORTS = [
  { key: 'nearest', label: 'Nearest first' },
  { key: 'newest', label: 'Newest first' },
] as const;

export const ProviderHomeScreen = () => {
  const { t } = useTranslation();
  const { navigate, providerId } = useApp();
  const { professional, confirmAvailability, loading: proLoading } = useProfessionalWithFallback(providerId);
  const { unread } = useUnreadNotifications(providerId);
  const [requests, setRequests] = useState<Booking[]>([]);
  const [historyStatus, setHistoryStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [declined, setDeclined] = useState<Set<string>>(new Set());
  const [feedStatus, setFeedStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const loading = feedStatus === 'loading';
  const [sort, setSort] = useState<(typeof SORTS)[number]['key']>('nearest');
  const [declining, setDeclining] = useState<Booking | null>(null);
  const [declineError, setDeclineError] = useState('');
  const [decliningBusy, setDecliningBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!professional?.id) {
      setRequests([]);
      setFeedStatus('loading');
      return;
    }
    let cancelled = false;
    api.provider
      .bookings()
      .then((data) => {
        if (cancelled) return;
        setRequests(data || []);
        setFeedStatus('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setRequests([]);
          setFeedStatus('failed');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [professional?.id, tick]);

  useEffect(() => {
    if (!professional?.id) {
      setHistoryStatus('loading');
      setMyBookings([]);
      return;
    }
    let cancelled = false;
    api.provider
      .myBookings()
      .then((data) => {
        if (cancelled) return;
        setMyBookings(data || []);
        setHistoryStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setHistoryStatus('failed');
      });
    return () => {
      cancelled = true;
    };
  }, [professional?.id, tick]);

  useEffect(() => {
    if (!professional?.id) return;
    // Refresh when the tab comes back to the foreground, plus a slow safety
    // net. A 15s timer refetched both feeds continuously, which burns the
    // Supabase quota and shows the provider a stale list anyway - the window
    // most providers check this screen in is idle.
    const refresh = () => setTick((n) => n + 1);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refresh);
    const t = setInterval(refresh, 60000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refresh);
      clearInterval(t);
    };
  }, [professional?.id]);

  const retryRequests = () => {
    setFeedStatus('loading');
    setTick((value) => value + 1);
  };

  const myId = professional?.id;
  const myRadius = professional?.service_radius_km || 60;
  const proHasCoords = professional?.latitude != null && professional?.longitude != null;

  const distanceTo = (b: Booking) =>
    b.latitude != null && b.longitude != null && proHasCoords
      ? haversineKm(professional!.latitude!, professional!.longitude!, b.latitude, b.longitude)
      : null;

  const newRequests = requests.filter((b) => {
    if (b.professional_id === myId) return true;
    if (declined.has(b.id)) return false;
    const km = distanceTo(b);
    if (km === null) return true;
    return km <= myRadius;
  });

  // The feed arrives newest-first from the API; distance sort is a re-order only.
  const orderedRequests =
    sort === 'newest'
      ? newRequests
      : [...newRequests].sort((a, b) => {
          const ka = distanceTo(a);
          const kb = distanceTo(b);
          if (ka === null) return kb === null ? 0 : 1;
          if (kb === null) return -1;
          return ka - kb;
        });

  // `assigned` belongs here too: an accepted job is neither a new request nor
  // history, so without this it vanishes from the Requests tab entirely.
  const active = myBookings.filter(
    (b) => b.status === 'assigned' || b.status === 'on_the_way' || b.status === 'started'
  );

  // Earnings snapshot for the strip above the feed
  const completed = myBookings.filter((b) => b.status === 'completed');
  const todayCompleted = completed.filter((b) => isToday(b.scheduled_date));
  const todayEarnings = todayCompleted.reduce((s, b) => s + Number(b.provider_earnings ?? b.total_amount), 0);
  const weekCompletedCount = completed.filter((b) => isToday(b.scheduled_date) || inLastSevenDays(b.scheduled_date)).length;

  const accept = async (b: Booking) => {
    setActionError(null);
    try {
      await api.provider.accept(b.id);
    } catch (err) {
      // Taken, expired or the availability toggle is off - the backend has
      // the reason, and navigating on to a detail screen as if it worked is
      // how "I accepted and nothing happened" happens.
      setActionError(
        err instanceof Error ? err.message : 'Could not accept this request. Please try again.',
      );
      setTick((n) => n + 1);
      return;
    }
    setTick((n) => n + 1);
    navigate({ name: 'provider-detail', bookingId: b.id });
  };

  const confirmDecline = async () => {
    if (!declining || decliningBusy) return;
    setDecliningBusy(true);
    try {
      await api.provider.decline(declining.id);
      setDeclined((prev) => new Set(prev).add(declining.id));
      setDeclining(null);
      setTick((n) => n + 1);
    } catch (err) {
      setDeclineError(err instanceof Error && err.message ? err.message : 'Could not decline this request.');
    } finally {
      setDecliningBusy(false);
    }
  };

  // The feed is routed by trade as well as distance, so say so on the header.
  const verified = isVerified(professional);
  const field = professional?.category_slug ? slugToLabel(professional.category_slug) : '';
  const feedScope = [
    t(field),
    professional?.service_area
      ? t('within {radius} km of {area}', { radius: myRadius, area: professional.service_area })
      : t('within {radius} km', { radius: myRadius }),
  ]
    .filter(Boolean)
    .join(' · ');

  if (!proLoading && !professional) {
    return (
      <div className="flex flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-950">
        <TopBar title={t("Requests")} showBack={false} />
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <Icons.UserPlus size={40} className="text-gray-300 dark:text-gray-600" />
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{t("No provider account found")}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("Sign in or create a provider account to receive booking requests.")}</p>
          <Button onClick={() => navigate({ name: 'provider-auth' })}>{t("Sign in as provider")}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto bg-[var(--ls-canvas)]">
        <div className="mx-auto flex w-full flex-col gap-5 px-4 pb-24 pt-4 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_38%] lg:items-start lg:gap-6 lg:py-6">
          <div className="contents lg:block lg:min-w-0">
            <div>
              <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-3xl bg-linear-to-br from-[#073f34] via-[#006747] to-[#14835e] p-4 text-white shadow-sm sm:p-6 lg:gap-x-3 lg:p-5 xl:p-6">
                <div className="flex min-w-0 flex-[1_1_18rem] items-center gap-3">
                  <Avatar name={professional?.name || t("Partner")} className="size-11 shrink-0 rounded-full ring-2 ring-white/40 sm:size-14" />
                  <div className="min-w-0">
                    <h1 className="break-words text-xl font-extrabold leading-tight tracking-tight text-white sm:text-2xl 2xl:text-3xl">
                      {professional?.name ? t("Hello, {name}", { name: professional.name }) : t("Requests and active jobs")}
                    </h1>
                    <p className="mt-1 flex items-start gap-1.5 text-xs leading-5 text-emerald-50 sm:text-sm">
                      <Icons.MapPin size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                      <span>{feedScope}</span>
                    </p>
                  </div>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 rounded-2xl bg-[var(--ls-surface)] p-2 text-[var(--ls-text)] sm:gap-3 sm:px-3 xl:w-auto">
                  <div className="flex w-full max-w-full items-center gap-2 text-sm font-semibold sm:w-auto">
                    {professional && verified && (
                      <AvailabilitySwitch providerId={professional.id} available={professional.accepting_jobs === true} confirmAvailability={confirmAvailability} />
                    )}
                    <span>{proLoading ? t("Loading profile…") : verified ? (professional?.accepting_jobs === true ? t("Available for work") : t("Not accepting new requests")) : t("Verification required")}</span>
                  </div>
                  <div className={isNative ? "contents" : "contents lg:hidden"}><AssistantLauncher /></div>
                  <Button variant="outline" type="button" onClick={() => navigate({ name: 'notifications' })} ariaLabel={unread > 0 ? t("Notifications, {count} unread", { count: unread }) : t("Notifications")} className={`relative min-h-11 min-w-11 px-2.5 ${isNative ? "" : "lg:hidden"}`}>
                    <Icons.Bell size={16} aria-hidden="true" />
                    {unread > 0 && <span aria-hidden="true" className="absolute right-2 top-2 size-1.5 rounded-full bg-[var(--ls-primary)]" />}
                  </Button>
                  <Button variant="outline" type="button" onClick={() => setTick((n) => n + 1)} ariaLabel={t("Refresh request feed")} className="ml-auto min-h-11 gap-2">
                    <Icons.RefreshCw size={15} aria-hidden="true" className={loading ? 'animate-spin motion-reduce:animate-none' : ''} />
                    {t("Refresh")}
                  </Button>
                </div>
              </header>

              {professional && !verified && (
                <Card className="mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t("Verify your identity to receive requests")}</p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{t(KYC_STATUS_LABEL[kycStatus(professional)])}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate({ name: 'provider-profile' })}>
                    {t("View verification")}
                  </Button>
                </Card>
              )}
              {actionError && (
                <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                  <Icons.AlertCircle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}
            </div>
            <section className="order-1 min-w-0 lg:mt-5">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2.5 sm:items-center">
                <SectionHeading title={t("New requests")} count={feedStatus === 'ready' ? newRequests.length : undefined} hint={feedScope} />
                <div className="flex w-full items-center gap-0.5 rounded-xl border border-[#e0e9e3] bg-[#ecf1ed] p-0.5 dark:border-gray-800 dark:bg-gray-800 sm:w-auto" role="group" aria-label={t("Sort requests")}>
                  {SORTS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      aria-pressed={sort === s.key}
                      onClick={() => setSort(s.key)}
                      className={`min-h-11 min-w-0 flex-1 break-words rounded-[0.625rem] sm:flex-auto px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:focus-visible:outline-emerald-400 ${sort === s.key ? 'bg-white text-emerald-800 shadow-sm dark:bg-gray-950 dark:text-emerald-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'}`}
                    >
                      {t(s.label)}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div role="status" className="space-y-3 pb-2">
                  <span className="sr-only">{t("Loading requests…")}</span>
                  <SkeletonCard /><SkeletonCard />
                </div>
              ) : feedStatus === 'failed' ? (
                <ProviderRequestsLoadError onRetry={retryRequests} />
              ) : orderedRequests.length === 0 ? (
                <Card className="pb-5 text-center">
                  <EmptyState icon={<Icons.Inbox size={24} />} title={t("No new requests right now")} subtitle={t("Matching service requests will appear here automatically.")} />
                  <Button variant="outline" onClick={() => setTick((n) => n + 1)} className="min-h-11">
                    <Icons.RefreshCw size={14} aria-hidden="true" /> {t("Check again")}
                  </Button>
                </Card>
              ) : (
                <div className={`grid gap-4 pb-2 ${orderedRequests.length > 1 ? "2xl:grid-cols-2" : ""}`}>
                  {orderedRequests.map((b) => (
                    <RequestCard
                      key={b.id}
                      booking={b}
                      km={distanceTo(b)}
                      photo={professional?.category_slug ? serviceImage(professional.category_slug) : undefined}
                      onView={() => navigate({ name: 'provider-detail', bookingId: b.id })}
                      onAccept={() => accept(b)}
                      onReject={() => { setDeclineError(''); setDeclining(b); }}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="contents lg:grid lg:min-w-0 lg:gap-5">
            <aside className="min-w-0">
              <section className="rounded-2xl border border-[var(--ls-border)] bg-[var(--ls-surface)] p-4">
                <SectionHeading title={t("Active jobs")} count={historyStatus === 'ready' ? active.length : undefined} />
                {historyStatus === 'loading' ? (
                  <Spinner className="py-4" />
                ) : historyStatus === 'failed' ? (
                  <BookingListError onRetry={() => setTick(n => n + 1)} />
                ) : active.length === 0 ? (
                  <div className="mt-3 flex items-start gap-3 rounded-xl bg-[#f3f6f3] px-3 py-4 dark:bg-gray-950">
                    <Icons.BriefcaseBusiness size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-800 dark:text-emerald-300" />
                    <div>
                      <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{t("No active jobs")}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">{t("Accept a request to track its progress here.")}</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    {active.map((b) => <ActiveJobCard key={b.id} booking={b} onClick={() => navigate({ name: 'provider-detail', bookingId: b.id })} />)}
                  </div>
                )}
              </section>
            </aside>
            <aside className="order-2 grid min-w-0 gap-4 lg:gap-5">
              <section className="rounded-2xl border border-[var(--ls-border)] bg-[var(--ls-surface)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionHeading title={t("Earnings summary")} />
                  <Button variant="outline" size="sm" onClick={() => navigate({ name: 'provider-earnings' })} className="min-h-11">
                    {t("View earnings")}
                  </Button>
                </div>
                {historyStatus === 'ready' && <dl className="mt-3 grid gap-2 lg:grid-cols-3">
                  {[
                    { label: 'Earned today', value: inr(todayEarnings) },
                    { label: 'Jobs today', value: todayCompleted.length },
                    { label: 'Jobs this week', value: weekCompletedCount },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-baseline justify-between gap-3 rounded-xl bg-[var(--ls-tint)] px-3 py-2 lg:flex-col lg:gap-1 lg:py-3">
                      <dt className="min-w-0 text-sm text-[var(--ls-muted)] lg:text-xs">{t(label)}</dt>
                      <dd className="break-words text-right text-sm font-bold tabular-nums text-[var(--ls-text)] lg:text-lg">{value}</dd>
                    </div>
                  ))}
                </dl>}
                {historyStatus === 'ready' && <WeeklyEarnings completed={completed} />}
              </section>

              <section aria-labelledby="provider-service-area" className="rounded-2xl border border-[var(--ls-border)] bg-[var(--ls-surface)] p-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#edf5ee] text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"><Icons.MapPin size={17} aria-hidden="true" /></span>
                  <h2 id="provider-service-area" className="text-sm font-bold text-gray-900 dark:text-gray-100">{t("Your service area")}</h2>
                </div>
                <dl className="mt-3 grid gap-2 border-t border-gray-100 pt-3 text-xs dark:border-gray-800">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-600 dark:text-slate-400">{t("Coverage")}</dt>
                    <dd className="break-words text-right font-semibold text-gray-800 dark:text-gray-200">{professional?.service_area || t("Your selected area")} · {myRadius} km</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-600 dark:text-slate-400">{t("Trade")}</dt>
                    <dd className="break-words text-right font-semibold text-gray-800 dark:text-gray-200">{t(field || "Home services")}</dd>
                  </div>
                </dl>
              </section>
            </aside>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!declining}
        busy={decliningBusy}
        title={t("Decline this request?")}
        message={
          declining
            ? t("The {service} request from {customer} will be passed to other providers. You won't be able to accept it later.", {
                service: t(declining.service_name), customer: declining.customer_name,
              })
            : ''
        }
        extra={declineError && <p role="alert" className="text-sm text-red-700">{t(declineError)}</p>}
        confirmLabel={t(declineError ? 'Retry decline' : 'Decline')}
        cancelLabel={t("Keep request")}
        onConfirm={confirmDecline}
        onCancel={() => setDeclining(null)}
      />
    </div>
  );
};

const SectionHeading = ({ title, count, hint }: { title: string; count?: number; hint?: string }) => (
  <div className="min-w-0">
    <div className="flex items-center gap-2">
      <h2 className="text-base font-bold tracking-tight text-gray-900 dark:text-gray-100 lg:text-lg">{title}</h2>
      {count !== undefined && (
        <span className="rounded-full bg-emerald-100/85 px-2 py-0.5 text-xs font-bold text-emerald-800 tabular-nums dark:bg-emerald-950 dark:text-emerald-300">
          {count}
        </span>
      )}
    </div>
    {hint && <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400 lg:hidden">{hint}</p>}
  </div>
);

/* Placeholder shown while the request feed is loading */
const SkeletonCard = () => (
  <div aria-hidden="true" className="motion-safe:animate-pulse rounded-2xl border border-[var(--ls-border)] bg-[var(--ls-surface)] p-4">
    <div className="flex items-center gap-3">
      <div className="h-11 w-11 shrink-0 rounded-xl bg-gray-100 dark:bg-gray-800" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="h-3 w-1/3 rounded bg-gray-100 dark:bg-gray-800" />
        <div className="h-2.5 w-1/4 rounded bg-gray-100 dark:bg-gray-800" />
      </div>
      <div className="h-6 w-14 shrink-0 rounded-lg bg-emerald-100/70" />
    </div>
    <div className="mt-4 space-y-2">
      <div className="h-2.5 w-3/4 rounded bg-gray-100 dark:bg-gray-800" />
      <div className="h-2.5 w-2/3 rounded bg-gray-100 dark:bg-gray-800" />
    </div>
    <div className="mt-4 flex gap-2">
      <div className="h-9 flex-1 rounded-lg bg-gray-100 dark:bg-gray-800" />
      <div className="h-9 flex-1 rounded-lg bg-emerald-100" />
    </div>
  </div>
);

const PILL = 'inline-flex items-center gap-1.5 rounded-lg bg-[#f0f4f1] px-2 py-1.5 text-xs font-medium text-slate-700 dark:bg-gray-800 dark:text-gray-300';

const ACTIVE_STATUS: Record<string, { label: string; chip: string; icon: 'check' | 'nav' | 'tool' }> = {
  assigned: { label: 'Accepted', chip: 'bg-sky-50 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400', icon: 'check' },
  on_the_way: { label: 'On the way', chip: 'bg-amber-50 text-amber-900 dark:bg-amber-900/30 dark:text-amber-400', icon: 'nav' },
  started: { label: 'In service', chip: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400', icon: 'tool' },
};

const ExpiryBanner = ({ deadline }: { deadline: string | null | undefined }) => {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [deadline]);
  if (!deadline) return null;
  const end = new Date(deadline).getTime();
  if (isNaN(end)) return null;
  if (end <= now) return null;
  const mins = Math.ceil((end - now) / MINUTE_MS);
  const urgent = mins <= 3;
  return (
    <span
      className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        urgent ? 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${urgent ? 'bg-red-500' : 'bg-emerald-500'}`} />
      {t("{minutes} min left", { minutes: mins })}
    </span>
  );
};

const ActiveJobCard = ({ booking, onClick }: { booking: Booking; onClick: () => void }) => {
  const { language, t } = useTranslation();
  const meta = ACTIVE_STATUS[booking.status] ?? ACTIVE_STATUS.assigned;
  return (
    <article className="rounded-xl border border-[var(--ls-border)] bg-[var(--ls-canvas)] p-3">
      <div className="flex items-start gap-2.5">
        <div className={`grid size-9 shrink-0 place-items-center rounded-lg ${meta.chip}`}>
          {meta.icon === 'nav' ? <Icons.Navigation size={16} aria-hidden="true" /> : meta.icon === 'tool' ? <Icons.Wrench size={16} aria-hidden="true" /> : <Icons.ClipboardCheck size={16} aria-hidden="true" />}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-bold text-[var(--ls-text)]">{t(booking.service_name)}</h3>
          <p className="mt-0.5 break-words text-xs leading-5 text-[var(--ls-muted)]">
            {booking.customer_name} · {formatRelativeDay(booking.scheduled_date, language)}, {booking.scheduled_time}
          </p>
        </div>
      </div>
      <p className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className={`rounded-full px-2 py-1 text-xs font-bold ${meta.chip}`}>{t(meta.label)}</span>
        <span className="text-sm font-bold tabular-nums text-[var(--ls-text)]">{inr(booking.provider_earnings ?? booking.total_amount)}</span>
      </p>
      <Button onClick={onClick} className="mt-3 min-h-11 w-full lg:w-auto">
        {t(booking.status === 'assigned' ? "Open job to start journey" : "View active job")}
        <Icons.ChevronRight size={15} aria-hidden="true" />
      </Button>
    </article>
  );
};

const RequestCard = ({
  booking,
  km,
  photo,
  onView,
  onAccept,
  onReject,
}: {
  booking: Booking;
  km: number | null;
  photo?: string;
  onView: () => void;
  onAccept: () => void;
  onReject: () => void;
}) => {
  const { language, t } = useTranslation();
  return (
  <article className="flex min-w-0 flex-col @container overflow-hidden rounded-2xl border border-[var(--ls-border)] bg-[var(--ls-surface)] shadow-sm">
    <div className="flex-1 px-4 pb-3.5 pt-4 lg:px-5">
      <div className="flex items-start gap-3">
        {photo ? (
          <img src={photo} alt="" loading="lazy" className="size-12 shrink-0 rounded-xl object-cover sm:size-14" />
        ) : (
          <Avatar name={booking.service_name} className="size-12 rounded-xl sm:size-14" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-bold leading-5 text-gray-900 dark:text-gray-100">{t(booking.service_name)}</h3>
          <p className="mt-1 break-words text-xs text-slate-600 dark:text-slate-400">{booking.customer_name}</p>
        </div>
        <ExpiryBanner deadline={booking.accept_deadline} />
      </div>

      <div className="mt-4 grid gap-3 @xl:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] @xl:items-start">
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            <span className={PILL}><Icons.Calendar size={13} aria-hidden="true" />{formatRelativeDay(booking.scheduled_date, language)}</span>
            <span className={PILL}><Icons.Clock size={13} aria-hidden="true" />{booking.scheduled_time}</span>
            {km !== null && (
              <span className={PILL}><Icons.Navigation size={13} aria-hidden="true" />{Math.round(km)} {t("km away")}</span>
            )}
          </div>
          <p className="flex items-start gap-1.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
            <Icons.MapPin size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span className="line-clamp-2 break-words">{booking.customer_address}</span>
          </p>
          {booking.notes && (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-2 text-xs leading-5 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
              <Icons.StickyNote size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
              <span className="line-clamp-2 break-words">{booking.notes}</span>
            </p>
          )}
        </div>
        <div className="min-w-0 rounded-xl bg-[#f2f7f3] px-3 py-2.5 text-slate-800 dark:bg-emerald-950/35 dark:text-slate-200 [&>dl]:mt-0 [&>dl]:border-0 [&>dl]:pt-0 [&>dl]:text-xs [&_dd]:text-right [&_dd]:tabular-nums">
          <JobOfferAmounts booking={booking} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-0">
        <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <Icons.Lock size={13} aria-hidden="true" /> {t("Phone unlocks after you accept")}
        </p>
        <button type="button" onClick={onView} className="inline-flex min-h-11 items-center gap-1 rounded-md text-xs font-bold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:text-emerald-300">
          {t("View request")} <Icons.ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>

    <div className="flex flex-wrap gap-2 border-t border-[var(--ls-border)] bg-[var(--ls-canvas)] px-4 py-3 lg:justify-end lg:px-5">
      <Button variant="outline" onClick={onReject} className="min-h-11 flex-1 text-xs font-semibold lg:min-w-24 lg:flex-none">
        {t("Decline")}
      </Button>
      <Button onClick={onAccept} className="min-h-11 flex-1 gap-2 text-xs lg:min-w-24 lg:flex-none">
        {t("Accept")} <Icons.ArrowRight size={14} aria-hidden="true" />
      </Button>
    </div>
  </article>
);
};

function WeeklyEarnings({ completed }: { completed: Booking[] }) {
  const { language, t } = useTranslation();
  const locale = language === 'hi' ? 'hi-IN' : 'en-IN';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index);
    const amount = completed
      .filter(job => new Date(job.scheduled_date + 'T00:00:00').getTime() === date.getTime())
      .reduce((total, job) => total + Number(job.provider_earnings ?? job.total_amount), 0);
    return { label: weekday.format(date), amount };
  });
  const peak = Math.max(...days.map(day => day.amount));
  if (!peak) return null;

  return (
    <figure className="mt-4 border-t border-[var(--ls-border)] pt-3">
      <figcaption className="text-sm font-semibold">{t("Last 7 days")}</figcaption>
      <ul className="mt-2 grid grid-cols-7 gap-1">
        {days.map(({ label, amount }) => (
          <li key={label} className="min-w-0 text-center text-xs text-[var(--ls-muted)]" title={inr(amount)}>
            <div aria-hidden="true" className="mb-1 flex h-16 items-end justify-center">
              <span className="w-4 rounded-t bg-[var(--ls-primary)]" style={{ height: (amount / peak) * 100 + '%' }} />
            </div>
            {label}<span className="sr-only"> {inr(amount)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
