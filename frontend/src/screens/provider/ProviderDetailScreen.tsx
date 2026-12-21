import { useTranslation } from '@/i18n/language';
import { JobOfferAmounts } from '@/components/JobOfferAmounts';
import * as Icons from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '@/context/app-context';
import { api, ApiError } from '@/services/api';
import {
  describeShareFailure,
  requestLocationPermission,
  setLocationShareState,
  useLocationShareState,
} from '@/services/providerTracking';
import { TopBar } from '@/components/PhoneShell';
import { Card, Spinner, Button, Badge } from '@/components/ui';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ProviderBookingLoadError } from './ProviderBookingLoadError';
import { paymentStatusLabel } from '@/utils/invoice';
import { inr, formatRelativeDay } from '@/utils/format';
import type { Booking, BookingStatus } from '@/types';

import { bookingStage } from '@/utils/bookingStage';

const MINUTE_MS = 60000;

const NEXT_STATUS: Record<BookingStatus, BookingStatus | null> = {
  confirmed: 'assigned',
  assigned: 'on_the_way',
  on_the_way: 'started',
  started: 'completed',
  completed: null,
  cancelled: null,
};

const ExpiryTimer = ({ deadline }: { deadline: string | null | undefined }) => {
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
  if (end <= now) return <span className="text-xs font-semibold text-red-600">{t("Expired")}</span>;
  const mins = Math.ceil((end - now) / MINUTE_MS);
  return <span className="text-xs font-semibold text-emerald-700">{t("Expires in")} {mins}m</span>;
};



export const ProviderDetailScreen = ({ bookingId }: { bookingId: string }) => {
  const { language, t } = useTranslation();
  const { back, navigate, providerId } = useApp();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [declineError, setDeclineError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [showCashConfirmation, setShowCashConfirmation] = useState(false);
  const share = useLocationShareState();

  const reload = () => {
    setLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  };

  useEffect(() => {
    let current = true;
    setLoading(true);
    api.provider
      .booking(bookingId)
      .then((data) => {
        if (!current) return;
        setBooking(data);
      })
      .catch((err: unknown) => {
        if (!current) return;
        setBooking(null);
        setUnavailable(err instanceof ApiError && err.status === 404);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => { current = false; };
  }, [bookingId, loadAttempt]);

  /** Ask for GPS, publish the first fix, and remember what the customer can see. */
  const startSharing = async (id: string) => {
    const permission = await requestLocationPermission();
    if (permission.status === 'granted') {
      try {
        await api.provider.updateLocation(id, permission.coords);
        setLocationShareState('active');
      } catch (err) {
        setLocationShareState('unavailable', describeShareFailure(err));
      }
      return;
    }
    setLocationShareState(
      permission.status === 'denied' ? 'denied' : 'unavailable',
      permission.status === 'denied'
        ? 'Location permission is blocked, so the customer cannot see you on the map.'
        : 'No GPS fix yet — the customer will see your status but not your position.',
    );
  };

  const advance = async () => {
    if (!booking) return;
    const next = NEXT_STATUS[booking.status];
    if (!next) return;
    setUpdating(true);
    setActionError(null);
    try {
      if (next === 'assigned') {
        await api.provider.accept(booking.id);
      } else if (next === 'on_the_way') {
        // The journey is what turns tracking on, so ask for location right here:
        // the prompt makes sense in context, and the first fix reaches the
        // customer's map immediately instead of waiting for the next poll.
        await api.provider.updateStatus(booking.id, next);
        await startSharing(booking.id);
      } else {
        await api.provider.updateStatus(booking.id, next as BookingStatus);
      }
    } catch (err) {
      // The backend explains the real reason ("expired", "someone else took
      // this job", "turn on Accept new requests"). Swallowing it left the
      // provider tapping Accept on a notification with nothing happening.
      setActionError(
        err instanceof Error ? err.message : 'Could not update this booking. Please try again.',
      );
    } finally {
      setUpdating(false);
    }
    // Re-read either way: the failure usually means the booking moved on.
    reload();
  };

  const retrySharing = async () => {
    if (!booking) return;
    setUpdating(true);
    await startSharing(booking.id);
    setUpdating(false);
  };

  const confirmReject = async () => {
    if (!booking || rejecting) return;
    setRejecting(true);
    try {
      await api.provider.decline(booking.id);
      setShowReject(false);
      back();
    } catch (err) {
      setDeclineError(err instanceof Error && err.message ? err.message : 'Could not decline this request.');
    } finally {
      setRejecting(false);
    }
  };

  const collectCash = async () => {
    if (updating) return;
    setUpdating(true);
    setActionError(null);
    try {
      setBooking(await api.provider.collectCash(bookingId));
      setShowCashConfirmation(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not record the cash payment.');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="flex flex-1 flex-col"><TopBar title={t("Booking Details")} /><Spinner className="py-20" /></div>;
  if (!booking) {
    return (
      <div className="flex flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-950">
        <TopBar title={t("Booking Details")} />
        <ProviderBookingLoadError
          unavailable={unavailable}
          onRetry={reload}
          onBack={back}
        />
      </div>
    );
  }

  const nextStatus = NEXT_STATUS[booking.status];
  const isCancelled = booking.status === 'cancelled';
  const isCompleted = booking.status === 'completed';
  // The number is released on accept, never on merely reading the request.
  const showPhone = Boolean(booking.customer_phone) && (booking.status !== 'confirmed' || booking.professional_id === providerId);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-950 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_minmax(0,1fr)] lg:[&>.app-topbar]:h-auto">
      <TopBar title={t("Booking Details")} />
      <div className="no-scrollbar mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-y-auto bg-[var(--ls-canvas)] p-4 sm:p-6 lg:col-span-2 lg:row-start-2 lg:grid lg:max-w-none lg:grid-cols-2 lg:content-start lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="contents lg:grid lg:gap-4">
          {/* Status */}
          <div className={`mb-4 rounded-2xl p-4 text-white lg:mb-0 lg:p-5 ${isCancelled ? 'bg-red-800' : isCompleted ? 'bg-emerald-900' : 'bg-[#006747]'}`}>
            <p className="text-xs text-white/80">{t("Current Status")}</p>
            <p className="text-lg font-bold">
              {booking.status === 'confirmed' ? t("Awaiting your response") : bookingStage[booking.status]}
            </p>
          </div>

          {/* Customer info */}
          <Card className="mb-3 p-4 lg:mb-0 lg:p-5">
            <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-gray-100">{t("Customer Details")}</h3>
            {booking.status === 'confirmed' && (
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs text-gray-500 dark:text-gray-400">{t("Accept window")}</span>
                <ExpiryTimer deadline={booking.accept_deadline} />
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-sm font-bold text-gray-600 dark:text-gray-300">
                {booking.customer_name[0]}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">{booking.customer_name}</p>
                {showPhone ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400">{booking.customer_phone}</p>
                ) : (
                  <p className="flex items-center gap-1 text-xs font-medium text-amber-600">
                    <Icons.Lock size={11} /> {t("Number unlocks after you accept")}
                  </p>
                )}
              </div>
              {showPhone ? (
                <a href={`tel:${booking.customer_phone}`} className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600">
                  <Icons.Phone size={18} />
                </a>
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
                  <Icons.Lock size={16} />
                </span>
              )}
            </div>
            {!showPhone && (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-dashed border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-400">
                <Icons.Lock size={13} className="mt-0.5 shrink-0" />
                <span>
                  The customer's number is hidden while this request is open. Accept the job to see
                  it and get the call button.
                </span>
              </p>
            )}
          </Card>
        </div>

        <div className="contents lg:grid lg:gap-4 lg:row-span-2 xl:row-span-1">
          {/* Service & address */}
          <Card className="mb-3 min-w-0 space-y-3 p-4 lg:mb-0 lg:p-5">
            <Detail icon={<Icons.Wrench size={15} />} label={t("Service")} value={booking.service_name} />
            <Detail icon={<Icons.Calendar size={15} />} label={t("Date")} value={formatRelativeDay(booking.scheduled_date, language)} />
            <Detail icon={<Icons.Clock size={15} />} label={t("Time")} value={booking.scheduled_time} />
            <Detail icon={<Icons.MapPin size={15} />} label={t("Address")} value={booking.customer_address} />
            {booking.notes && <Detail icon={<Icons.StickyNote size={15} />} label={t("Notes")} value={booking.notes} />}
            {/* Real turn-by-turn directions live in the Google Maps app — Google's
                terms don't allow embedded navigation inside a WebView. */}
            {booking.latitude != null && booking.longitude != null && (
              <button
                type="button"
                onClick={() =>
                  window.open(
                    `https://www.google.com/maps/dir/?api=1&destination=${booking.latitude},${booking.longitude}`,
                    '_blank',
                    'noopener',
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-2.5 text-sm font-semibold text-emerald-700 lg:w-fit lg:px-4 hover:bg-emerald-50 active:bg-emerald-100 dark:border-gray-700 dark:bg-gray-900 dark:text-emerald-400 dark:hover:bg-emerald-900/30"
              >
                <Icons.Navigation size={16} /> {t("Navigate to Customer")}
              </button>
            )}
          </Card>

          {/* Location sharing status */}
          {booking.status === 'on_the_way' && (
            <Card className="mb-3 p-4 lg:mb-0 lg:p-5">
              <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-gray-100">{t("Location Sharing")}</h3>
              {share.state === 'active' && (
                <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                  <Icons.MapPin size={14} className="mt-0.5" />
                  <span>
                    Live location is streaming to the customer. If the map doesn't show you, switch to high-accuracy GPS and disable battery-saving mode for this app.
                  </span>
                </div>
              )}
              {share.state === 'denied' && (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    <Icons.AlertCircle size={14} className="mt-0.5" />
                    <span>
                      {share.detail || 'Location permission is blocked, so the customer cannot see your position. Allow access in device settings and retry.'}
                    </span>
                  </div>
                  <Button variant="outline" size="sm" onClick={retrySharing} disabled={updating} className="w-full lg:w-auto">
                    <Icons.RefreshCw size={14} /> {t("Retry Sharing")}
                  </Button>
                </div>
              )}
              {(share.state === 'unavailable' || share.state === 'idle') && share.detail && (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                    <Icons.AlertTriangle size={14} className="mt-0.5" />
                    <span>{share.detail}</span>
                  </div>
                  <Button variant="outline" size="sm" onClick={retrySharing} disabled={updating} className="w-full lg:w-auto">
                    <Icons.RefreshCw size={14} /> {t("Retry Sharing")}
                  </Button>
                </div>
              )}
              {share.state === 'idle' && !share.detail && (
                <div className="flex items-start gap-2 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                  <Icons.MapPin size={14} className="mt-0.5" />
                  <span>{t("Waiting for a GPS fix to share with the customer.")}</span>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* Payment */}
        <Card className="p-4 lg:p-5">
          <h3 className="mb-2 text-sm font-bold text-gray-900 dark:text-gray-100">{t("Payment")}</h3>
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 dark:text-gray-400">{t("Method")}</span>
            <Badge tone="info">{booking.payment_method.toUpperCase()}</Badge>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-gray-500 dark:text-gray-400">{t("Status")}</span>
            <Badge tone={booking.payment_status === 'paid' ? 'success' : 'warning'}>
              {paymentStatusLabel(booking)}
            </Badge>
          </div>
          <JobOfferAmounts booking={booking} />
        </Card>
      </div>

      {/* Actions */}
      {!isCancelled && !isCompleted && (
        <div className="shrink-0 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 lg:col-start-2 lg:row-start-1 lg:max-w-[55vw] lg:border-t-0 lg:border-b lg:px-6">
          {actionError && (
            <div className="mb-2.5 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700 dark:bg-red-950/50 dark:text-red-300">
              <Icons.AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}
          <div className="flex items-center gap-3 lg:justify-end">
            {booking.status === 'confirmed' && (
              <Button variant="outline" onClick={() => { setDeclineError(''); setShowReject(true); }} disabled={updating} className="text-red-500">
                {t("Reject")}
              </Button>
            )}
            <Button onClick={advance} disabled={updating} className="flex-1 lg:min-w-48 lg:flex-none">
              {t(updating ? 'Updating...' : nextStatus === 'assigned' ? 'Accept Request' : nextStatus === 'on_the_way' ? 'Start Journey' : nextStatus === 'started' ? 'Start Service' : 'Mark Complete')}
            </Button>
          </div>
        </div>
      )}
      {isCompleted && (
        <div className="flex shrink-0 flex-wrap items-center gap-3 lg:justify-end border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 lg:col-start-2 lg:row-start-1 lg:max-w-[55vw] lg:border-t-0 lg:border-b lg:px-6">
          {booking.payment_method === 'cash' && booking.payment_status === 'cash' && (
            <Button variant="outline" onClick={() => { setActionError(null); setShowCashConfirmation(true); }}>
              {t("Record cash collected")}
            </Button>
          )}
          <Button onClick={() => navigate({ name: 'invoice', bookingId })} className="flex-1 lg:min-w-48 lg:flex-none">
            <Icons.Receipt size={16} /> {t("Generate Invoice")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={showCashConfirmation}
        busy={updating}
        title={t("Confirm cash collection")}
        message={`Confirm that you received ${inr(booking.total_amount)} in cash from the customer.`}
        extra={actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
        confirmLabel={t("Record payment")}
        cancelLabel={t("Cancel")}
        onConfirm={collectCash}
        onCancel={() => setShowCashConfirmation(false)}
      />
      <ConfirmDialog
        open={showReject}
        busy={rejecting}
        title={t("Reject this request?")}
        message={`The ${booking.service_name} request will be passed to other providers. You won't be able to accept it later.`}
        extra={declineError && <p role="alert" className="text-sm text-red-700">{declineError}</p>}
        confirmLabel={declineError ? 'Retry decline' : t("Reject")}
        cancelLabel={t("Keep request")}
        onConfirm={confirmReject}
        onCancel={() => setShowReject(false)}
      />
    </div>
  );
};

const Detail = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="flex items-start gap-2">
    <span className="mt-0.5 text-gray-400 dark:text-gray-500">{icon}</span>
    <div className="min-w-0 flex-1">
      <p className="text-xs text-gray-400 dark:text-gray-500">{label}</p>
      <p className="wrap-anywhere text-sm font-medium text-gray-700 dark:text-gray-200">{value}</p>
    </div>
  </div>
);
