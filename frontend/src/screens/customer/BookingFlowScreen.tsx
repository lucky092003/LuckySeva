import { useTranslation } from '@/i18n/language';
import { useState, useEffect, useMemo, useRef } from 'react';
import * as Icons from 'lucide-react';
import { useApp } from '@/context/app-context';
import { useServiceDetail, useCustomerCoords, NEARBY_LIMIT } from '@/hooks';
import { ApiError, api } from '@/services/api';
import { fetchCurrentLocation, geocodeAddress } from '@/services/location';
import {
  EMPTY_ADDRESS,
  applyDetails,
  composeAddress,
  isAddressValid,
  missingAddressFields,
  splitAddress,
  validateAddress,
  type AddressParts,
} from '@/services/address';
import { TopBar } from '@/components/PhoneShell';
import { CheckoutQuoteStatus } from './CheckoutQuoteStatus';
import { ServiceLoadError } from './ServiceLoadError';
import { BookingProgress } from './BookingProgress';
import { AddressForm } from '@/components/AddressForm';
import { Card, Spinner, Button, Stars, Avatar, VerifiedBadge } from '@/components/ui';
import { inr, toISODate } from '@/utils/format';
import { isVerified } from '@/utils/kyc';
import { bookingDefaultAddress } from '@/utils/bookingDefaultAddress';
import { checkoutIntent, pendingCheckoutMatches } from '@/utils/checkoutIntent';
import type { Booking, AddressRow, Service } from '@/types';

/**
 * Slot labels double as the stored `bookings.scheduled_time` value, which every
 * screen renders verbatim — so they stay `HH:MM AM/PM` and `minutes` is only
 * used to work out whether a slot is still bookable.
 */
const TIME_SLOTS = [
  { label: '08:00 AM', minutes: 8 * 60 },
  { label: '10:00 AM', minutes: 10 * 60 },
  { label: '11:00 AM', minutes: 11 * 60 },
  { label: '12:00 PM', minutes: 12 * 60 },
  { label: '02:00 PM', minutes: 14 * 60 },
  { label: '04:00 PM', minutes: 16 * 60 },
  { label: '06:00 PM', minutes: 18 * 60 },
];

/** Days offered in the picker, starting today. */
const BOOKING_DAYS = 7;

/** Notice a professional needs before a same-day visit, in minutes. */
const MIN_LEAD_MINUTES = 120;

/** Flat fee added on top of whichever professional the customer picks. */
const VISIT_FEE = 49;

/** Surcharge for booking one of the top-5 recommended professionals. */
const PRIORITY_FEE = 99;

/** Steps: pick professional, date & time, address, review. */
const PRO_STEP = 1;
const WHEN_STEP = 2;
const ADDR_STEP = 3;
const REVIEW_STEP = 4;

const PAYMENT_METHODS = [
  { key: 'cash', label: 'Pay with Cash', icon: 'Banknote', desc: 'Pay the professional after service' },
  { key: 'upi', label: 'UPI', icon: 'Smartphone', desc: 'GPay, PhonePe, Paytm & more' },
  { key: 'card', label: 'Credit / Debit Card', icon: 'CreditCard', desc: 'Mastercard, Visa, RuPay' },
  { key: 'netbanking', label: 'Net Banking', icon: 'Landmark', desc: 'All major banks supported' },
] as const;

/** Default address first so the one the customer actually uses sits at the top. */
const sortSavedAddresses = (list: AddressRow[]) =>
  [...list].sort((a, b) => Number(b.is_default) - Number(a.is_default));

/** Human label for a coupon: percent codes may arrive as 0.2 or 20. */
const couponLabel = (c: { discount_type: 'percent' | 'flat'; discount_value: number }) => {
  if (c.discount_type === 'percent') {
    const pct = Math.round(c.discount_value > 1 ? c.discount_value : c.discount_value * 100);
    return `${pct}% OFF`;
  }
  return `₹${Math.round(c.discount_value)} OFF`;
};

import type { PublicSelection } from '@/context/app-context';
import { rememberPublicBooking } from '@/services/publicBookingEvents';

export const BookingFlowScreen = ({ serviceId, professionalId, selection }: { serviceId: string; professionalId?: string; selection?: PublicSelection }) => {
  const { t } = useTranslation();
  const { navigate, customer } = useApp();
  const savedCoords = useCustomerCoords();
  const coords = selection ?? savedCoords;
  const { service, providers, nearby, loading, unavailable, retry, located } = useServiceDetail(serviceId, coords);

  const [step, setStep] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => { viewport.current?.scrollTo?.(0, 0); }, [step]);
  /** Which professional the customer picked in step 1, if any. */
  const [pickedId, setPickedId] = useState<string | null>(professionalId || null);
  /** Bookable day as `YYYY-MM-DD`, so the choice survives the window moving. */
  const [date, setDate] = useState(() => toISODate(new Date()));
  const [slot, setSlot] = useState('');
  const [submitError, setSubmitError] = useState('');
  const checkoutRequests = useRef(new Map<string, string>());
  const [addr, setAddr] = useState<AddressParts>({ ...EMPTY_ADDRESS, pincode: selection?.pincode ?? '' });
  const [locCoords, setLocCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [savedAddressStatus, setSavedAddressStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [savedAddressAttempt, setSavedAddressAttempt] = useState(0);
  const [savedAddrs, setSavedAddrs] = useState<AddressRow[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [showAddrErrors, setShowAddrErrors] = useState(false);
  // Default only before the customer chooses or edits the address for this booking.
  const addressChosen = useRef(false);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [method, setMethod] = useState<string>('cash');
  /**
   * Coupons are read from the database (admin-managed), never guessed
   * client-side: the old hardcoded LUCKY20/SEVA50/CLEAN100 map let the review
   * step show a discount the server knew nothing about, so the invoice
   * charged full price. The final yes/no still comes from the server quote.
   */
  type CouponRow = {
    code: string;
    description: string;
    discount_type: 'percent' | 'flat';
    discount_value: number;
    category_slug: string | null;
    min_amount: number | null;
    note: string | null;
  };
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  useEffect(() => {
    api.customer.coupons().then((c) => setCoupons(c || [])).catch(() => setCoupons([]));
  }, []);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponRow | null>(null);

  const address = composeAddress(addr);
  const addrErrors = validateAddress(addr);
  const addrValid = isAddressValid(addr);
  const missing = missingAddressFields(addrErrors);

  /** Any hand edit means the form no longer matches the selected saved address. */
  const updateAddr = (patch: Partial<AddressParts>) => {
    addressChosen.current = true;
    setLocCoords(null);
    setSelectedAddressId(null);
    setAddr((prev) => ({ ...prev, ...patch }));
  };

  const applySavedAddress = (a: AddressRow) => {
    addressChosen.current = true;
    setAddr(splitAddress(a.full_address));
    setLocCoords(a.latitude != null && a.longitude != null ? { latitude: a.latitude, longitude: a.longitude } : null);
    setSelectedAddressId(a.id);
  };

  const fillFromDetails = (loc: { address: string; details: Record<string, string>; latitude: number; longitude: number }) => {
    setLocCoords({ latitude: loc.latitude, longitude: loc.longitude });
    setSelectedAddressId(null);
    let parts = applyDetails(loc.details);
    if (!parts.houseNo && !parts.area && !parts.city) {
      const fallback = splitAddress(loc.address);
      if (fallback.houseNo || fallback.area || fallback.city) parts = fallback;
    }
    setAddr((prev) => ({
      houseNo: parts.houseNo || prev.houseNo,
      area: parts.area || prev.area,
      city: parts.city || prev.city,
      state: parts.state || prev.state,
      pincode: parts.pincode || prev.pincode,
    }));
  };

  useEffect(() => {
    if (step !== ADDR_STEP) return;
    let active = true;
    setSavedAddressStatus('loading');
    api.customer
      .addresses()
      .then((data) => {
        if (!active) return;
        const addresses = sortSavedAddresses(data || []);
        setSavedAddrs(addresses);
        setSavedAddressStatus('ready');
        const savedDefault = bookingDefaultAddress(addresses, addressChosen.current, selection?.pincode);
        if (savedDefault) applySavedAddress(savedDefault);
      })
      .catch(() => {
        if (!active) return;
        setSavedAddrs([]);
        setSavedAddressStatus('failed');
      });
    return () => { active = false; };
  }, [step, selection?.pincode, savedAddressAttempt]);

  // Pinned once per mount. Rebuilding it every render meant that leaving the app
  // open across midnight re-labelled every chip and silently moved the selected
  // index onto a different calendar day.
  const dates = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: BOOKING_DAYS }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      return d;
    });
  }, []);

  const selectedDate = dates.find((d) => toISODate(d) === date) ?? dates[0];
  const dateLabel = selectedDate.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  // Recomputed each render rather than memoised on purpose: the lead-time cut-off
  // moves with the wall clock, and this screen is not hot enough to care.
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayISO = toISODate(now);
  const isToday = date === todayISO;

  /**
   * Takes the day explicitly rather than closing over `date`. The date chips call
   * this for the day being *switched to*, which is not the day still in state,
   * so a closure here would silently validate the previous day's pick.
   */
  const slotPastOn = (dayISO: string, minutes: number) =>
    dayISO === todayISO && minutes < nowMinutes + MIN_LEAD_MINUTES;

  const isSlotPast = (minutes: number) => slotPastOn(date, minutes);
  const availableSlots = TIME_SLOTS.filter((s) => !isSlotPast(s.minutes));
  const nextFreeSlot = availableSlots.length ? availableSlots[0].label : '';

  /** The chosen slot, re-checked against the current time at the moment it is used. */
  const chosenSlot = TIME_SLOTS.find((s) => s.label === slot);
  const whenValid = !!chosenSlot && !isSlotPast(chosenSlot.minutes);

  // Same honesty rule as the service screen: only rank by distance when the
  // customer actually has coordinates, otherwise fall back to top rated.
  const candidates = useMemo(() => {
    const list = located ? nearby : nearby.length ? nearby : providers;
    return list.slice(0, NEARBY_LIMIT);
  }, [located, nearby, providers]);

  // A professionalId handed in from the profile screen may sit outside the top
  // 5, so resolve it from the wider list too. Falling back to null would let the
  // customer reach the review step with nobody assigned.
  const picked = useMemo(() => {
    if (!pickedId) return null;
    return (
      candidates.find((p) => p.id === pickedId) ||
      nearby.find((p) => p.id === pickedId) ||
      providers.find((p) => p.id === pickedId) ||
      null
    );
  }, [candidates, nearby, providers, pickedId]);

  /**
   * A professional's `starting_price` is one flat floor for everything they
   * offer, so charging it for every service overcharges most jobs. Read the
   * real price for THIS service out of the professional_services join instead,
   * and only fall back to the floor when the join has no row for it.
   */
  const [proServices, setProServices] = useState<Record<string, Service[]>>({});

  useEffect(() => {
    const targets = candidates.filter((p) => !proServices[p.id]);
    if (targets.length === 0) return;
    let active = true;
    Promise.all(
      targets.map((p) =>
        api.catalog
          .professional(p.id)
          .then((res) => [p.id, (res.services || []).map((r) => r.service).filter(Boolean)] as const)
          .catch(() => [p.id, [] as Service[]] as const)
      )
    ).then((pairs) => {
      if (!active) return;
      setProServices((prev) => {
        const next = { ...prev };
        for (const [pid, svcs] of pairs) next[pid] = svcs;
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [candidates, proServices]);

  const priorityFee = picked && candidates.some((p) => p.id === picked.id) ? PRIORITY_FEE : 0;
  const serviceForQuote = service?.id;
  const providerForQuote = picked?.id ?? null;
  const couponForQuote = appliedCoupon?.code ?? null;
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const quoteRequest = useMemo(() => ({
    attempt: quoteAttempt,
    address: addr,
    location: locCoords,
    input: {
      service_id: serviceForQuote,
      professional_id: providerForQuote,
      visit_fee: VISIT_FEE,
      priority_fee: priorityFee,
      coupon_code: couponForQuote,
    },
  }), [quoteAttempt, addr, locCoords, serviceForQuote, providerForQuote, priorityFee, couponForQuote]);
  const [quoteResult, setQuoteResult] = useState<{
    request: typeof quoteRequest;
    quote: { total: number; discount: number; basePrice: number; priorityFee: number; location: NonNullable<typeof locCoords> } | null;
  } | null>(null);
  const currentQuote = quoteResult?.request === quoteRequest ? quoteResult : null;
  const serverQuote = currentQuote?.quote ?? null;

  useEffect(() => {
    const { service_id, ...input } = quoteRequest.input;
    if (!service_id || step !== REVIEW_STEP) return;
    let active = true;
    const load = async () => {
      const location = quoteRequest.location ?? await geocodeAddress(quoteRequest.address);
      if (!active) return;
      if (!location) {
        setQuoteResult({ request: quoteRequest, quote: null });
        return;
      }
      const q = await api.customer.quote({
        ...input,
        service_id,
        latitude: location.latitude,
        longitude: location.longitude,
      });
      if (!active) return;
      if (q.error && input.coupon_code) {
        setAppliedCoupon(null);
        setCouponError(q.error);
        return;
      }
      setQuoteResult({
        request: quoteRequest,
        quote: q.error ? null : {
          total: q.total,
          discount: q.discount,
          basePrice: q.base_price,
          priorityFee: q.priority_fee ?? input.priority_fee,
          location,
        },
      });
    };
    void load().catch(() => {
      if (active) setQuoteResult({ request: quoteRequest, quote: null });
    });
    return () => { active = false; };
  }, [quoteRequest, step]);

  /** What this professional actually charges for the selected service. */
  const priceFor = (proId: string, floor: number) => {
    const match = proServices[proId]?.find((s) => s.id === serviceId);
    return match ? Number(match.starting_price) || floor : floor;
  };

  if (loading) return <div className="flex flex-1 flex-col"><TopBar title={t("Book Service")} /><Spinner className="py-20" /></div>;
  if (!service) return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-gray-50">
      <TopBar title={t("Book Service")} />
      <ServiceLoadError unavailable={unavailable} onRetry={retry} />
    </div>
  );

  const base = picked
    ? priceFor(picked.id, Number(picked.starting_price) || service.starting_price)
    : service.starting_price;
  const visitFee = VISIT_FEE;
  const shownDiscount = serverQuote?.discount ?? 0;

  const applyCoupon = () => {
    const code = couponCode.toUpperCase().trim();
    setCouponError('');
    if (!code) return;
    const row = coupons.find((c) => c.code === code);
    if (!row) {
      // Not in the loaded list (maybe the list failed to load). Let the server
      // quote judge it - it answers with the reason when a code is unusable.
      setAppliedCoupon({
        code,
        description: '',
        discount_type: 'flat',
        discount_value: 0,
        category_slug: null,
        min_amount: null,
        note: null,
      });
      return;
    }
    setAppliedCoupon(row);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
  };

  const confirm = async () => {
    if (submitting || !serverQuote) return;
    if (!customer?.name || !customer?.phone) {
      navigate({ name: 'auth' });
      return;
    }
    if (!addrValid) {
      setStep(ADDR_STEP);
      setShowAddrErrors(true);
      return;
    }
    // Re-checked here because `canNext` only gates the Continue button: the
    // customer can sit on the review step long enough for a same-day slot to
    // drop inside the lead time. Send them back rather than posting a booking
    // that the server has to reject.
    if (!whenValid) {
      setSlot('');
      setStep(WHEN_STEP);
      return;
    }
    setSubmitError('');
    setSubmitting(true);
    const { latitude, longitude } = serverQuote.location;
    let booking: Booking;
    try {
      const checkout = {
        customer_name: customer.name,
        customer_phone: customer.phone,
        customer_address: address,
        address_id: selectedAddressId,
        latitude,
        longitude,
        service_id: service.id,
        service_name: service.name,
        professional_id: picked?.id || null,
        professional_name: picked?.name || 'Auto-assign',
        scheduled_date: date,
        scheduled_time: slot,
        notes,
        base_price: base,
        visit_fee: visitFee,
        // The server recomputes this from the top-N check; sent only so the
        // displayed total and the stored total agree before the response.
        priority_fee: priorityFee,
        total_amount: serverQuote.total,
        // The server re-prices this anyway; sending it makes an unusable code
        // a 400 ("coupon_invalid") instead of a quiet full-price booking.
        coupon_code: appliedCoupon?.code || null,
        payment_method: method,
      };
      const intent = checkoutIntent(checkout);
      const storageKey = 'luckyseva.pendingCheckout';
      let requestId = checkoutRequests.current.get(intent);
      try {
        const pending = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
        if (pendingCheckoutMatches(pending?.intent, intent) && typeof pending.id === 'string') requestId = pending.id;
      } catch { /* In-memory retries still work when browser storage is unavailable. */ }
      if (!requestId) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
        requestId = crypto.randomUUID?.() ??
          `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        checkoutRequests.current.set(intent, requestId);
      }
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ intent, id: requestId }));
      } catch { /* Browser storage may be unavailable. */ }
      booking = await api.customer.createBooking({ ...checkout, request_id: requestId, expected_total: serverQuote.total });
      if (selection) rememberPublicBooking(booking.id);
      checkoutRequests.current.delete(intent);
      try { sessionStorage.removeItem(storageKey); } catch { /* Storage unavailable. */ }
    } catch (e) {
      setSubmitting(false);
      if (e instanceof ApiError && e.code === 'booking_price_changed') {
        setQuoteAttempt((value) => value + 1);
      }
      // Swallowing this made a rejected POST look like the button had frozen.
      setSubmitError(
        e instanceof ApiError ? e.message : 'Could not place the booking. Please try again.'
      );
      return;
    }
    setSubmitting(false);
    if (method === 'cash') {
      navigate({ name: 'booking-success', bookingId: booking.id });
    } else {
      navigate({ name: 'payment', bookingId: booking.id });
    }
  };

  const fetchLocation = async () => {
    addressChosen.current = true;
    setLocating(true);
    setLocError('');
    try {
      const loc = await fetchCurrentLocation();
      fillFromDetails(loc);
    } catch (e) {
      setLocError(e instanceof Error ? e.message : 'Could not fetch your location.');
    } finally {
      setLocating(false);
    }
  };

  const goNext = () => {
    // A failed submit describes the payload they just changed, so it goes stale
    // the moment they move off the review step.
    setSubmitError('');
    if (step === ADDR_STEP && !addrValid) {
      setShowAddrErrors(true);
      return;
    }
    setShowAddrErrors(false);
    if (step === ADDR_STEP) setQuoteAttempt((value) => value + 1);
    setStep(step + 1);
  };

  const canNext =
    // With nobody to choose from the flow falls through to auto-assign, so the
    // picker must not be able to block the customer on an empty list.
    step === PRO_STEP ? !picked || !!candidates.find((p) => p.id === pickedId)
      : step === WHEN_STEP ? whenValid
      : step === ADDR_STEP ? addrValid
      : true;

  const actions = (
      <div className="shrink-0 border-t border-[var(--ls-border)] bg-[var(--ls-surface)] lg:border-0">
        {submitError && (
          <p role="alert" className="mx-3 lg:mx-6 mb-2 mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
            {submitError}
          </p>
        )}
        <div className="flex items-center gap-3 p-3 lg:p-5">
          {step > PRO_STEP && (
            <Button
            variant="outline"
            onClick={() => {
              setSubmitError('');
              setStep(step - 1);
            }}
          >
            {t("Back")}
          </Button>
          )}
          {step < REVIEW_STEP ? (
            <Button onClick={goNext} disabled={!canNext} className="flex-1">
              {t("Continue")}
            </Button>
          ) : (
            <Button onClick={confirm} disabled={submitting || !serverQuote} className="flex-1">
              {submitting ? t('Confirming...') : !serverQuote ? t('Waiting for total') : t(method === 'cash' ? 'Confirm · {amount}' : 'Pay {amount}', { amount: inr(serverQuote.total) })}
            </Button>
          )}
        </div>
      </div>
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <TopBar title={t("Book Service")} />
      <BookingProgress step={step} />

      <div ref={viewport} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:py-6">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,32%)] lg:gap-8">
          <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--ls-border)] bg-[var(--ls-surface)] p-3 lg:hidden">
            {picked && <Avatar src={picked.avatar_url} name={picked.name} className="size-11 rounded-xl" />}
            <div className="min-w-0 wrap-anywhere">
              <p className="font-bold">{t(service.name)}</p>
              <p className="text-sm text-[var(--ls-muted)]">{picked?.name ?? t("Starting price")} · {inr(base)}</p>
            </div>
          </div>
          <div className="min-w-0">
            {step === PRO_STEP && (
              <div>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg font-bold text-gray-900">{t("Choose a Professional")}</h3>
                  <span className="text-xs text-gray-600">
                    {located ? t("Nearby") : t("Top rated")} · {candidates.length}
                  </span>
                </div>

                <div className="grid min-w-0 grid-cols-1 gap-3">
                  <button type="button" onClick={() => setPickedId(null)} aria-pressed={!picked}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--ls-border)] bg-[var(--ls-surface)] p-4 text-start aria-pressed:border-[var(--ls-primary)] aria-pressed:bg-[var(--ls-tint)]">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <Icons.UsersRound size={18} />{t("Match me with a professional")}
                    </span>
                    <span className="flex items-center gap-2 text-sm text-[var(--ls-primary)]">
                      {t("Estimated total")} <strong>{inr(service.starting_price + visitFee)}</strong>
                      {!picked && <Icons.Check size={17} />}
                    </span>
                  </button>
                  {candidates.length === 0 && (
                    <Card className="p-4 text-center text-sm text-gray-500">
                      {t("Add your service address to check whether a verified professional can take this booking.")}
                    </Card>
                  )}
                  {candidates.map((pro) => {
                    const selected = pro.id === pickedId;
                    const price = priceFor(pro.id, Number(pro.starting_price) || service.starting_price);
                    return (
                      <button key={pro.id} onClick={() => setPickedId(pro.id)} aria-pressed={selected}
                        className={`min-w-0 rounded-2xl border p-4 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:p-5 ${selected
                          ? 'border-[var(--ls-primary)] bg-[var(--ls-tint)] ring-1 ring-[var(--ls-primary)]'
                          : 'border-[var(--ls-border)] bg-[var(--ls-surface)] hover:border-[var(--ls-primary)]'}`}>
                        <div className="flex items-start gap-3">
                          <Avatar src={pro.avatar_url} name={pro.name} className="size-12 shrink-0 rounded-2xl text-sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <p className="wrap-anywhere text-base font-bold">{pro.name}</p>
                              {isVerified(pro) && <VerifiedBadge />}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
                              <Stars rating={pro.rating} size={12} />
                              <strong>{pro.rating}</strong>
                              <span className="text-[var(--ls-muted)]">({pro.reviews_count})</span>
                            </div>
                          </div>
                          <span className={`grid size-6 shrink-0 place-items-center rounded-full border ${selected
                            ? 'border-transparent bg-[var(--ls-primary)] text-[var(--ls-on-primary)]'
                            : 'border-[var(--ls-muted)]'}`}>
                            {selected && <Icons.Check size={16} />}
                          </span>
                        </div>
                        <p className="mt-3 text-sm text-[var(--ls-muted)]">
                          {t("{years} yrs experience", { years: pro.experience_years })} · {t("{count} jobs", { count: pro.completed_jobs })}
                          {located && pro.distance_km != null && ` · ${pro.distance_km} km`}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ls-border)] pt-3">
                          <span className="text-sm">{t("Estimated total")}</span>
                          <strong className="text-xl text-[var(--ls-primary)]">{inr(price + VISIT_FEE + PRIORITY_FEE)}</strong>
                        </div>
                        <p className="mt-1 text-[13px] text-[var(--ls-muted)]">
                          <span className="inline-block">{t("Service")} {inr(price)}</span> ·{' '}
                        <span className="inline-block">{t("Visit fee")} {inr(VISIT_FEE)}</span> ·{' '}
                        <span className="inline-block">{t("Priority charge")} {inr(PRIORITY_FEE)}</span>
                        </p>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-[var(--ls-muted)]">
                  {picked
                    ? t("Review your professional and final price before confirming.")
                    : t("Review the final price before confirming. We’ll match you with a professional after you book.")}
                </p>
              </div>
            )}

            {step === WHEN_STEP && (
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-baseline justify-between">
                    <h3 className="text-sm font-bold text-gray-900">{t("Select Date")}</h3>
                    <span className="text-xs text-gray-600">{t("Next")} {BOOKING_DAYS} {t("days")}</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label={t("Select a date")}>
                    {dates.map((d) => {
                      const iso = toISODate(d);
                      const active = date === iso;
                      return (
                        <button
                          key={iso}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setDate(iso);
                            // A slot that was bookable on the old day can be inside
                            // the lead time on the new one, so drop a pick that no
                            // longer holds rather than letting `whenValid` silently
                            // fail with Continue greyed out and no explanation.
                            setSlot((prev) => {
                              const chosen = TIME_SLOTS.find((s) => s.label === prev);
                              if (!chosen) return prev;
                              return slotPastOn(iso, chosen.minutes) ? '' : prev;
                            });
                          }}
                          className={`flex min-w-16 shrink-0 flex-col items-center rounded-xl border px-3 py-2.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${active ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 bg-white'}`}
                        >
                          <span className={`text-xs font-medium ${active ? 'text-emerald-600' : 'text-gray-600'}`}>
                            {iso === todayISO
                              ? t("Today")
                              : d.toLocaleDateString('en-IN', { weekday: 'short' })}
                          </span>
                          <span className={`text-base font-bold ${active ? 'text-emerald-600' : 'text-gray-900'}`}>{d.getDate()}</span>
                          <span className={`text-xs ${active ? 'text-emerald-600' : 'text-gray-600'}`}>
                            {d.toLocaleDateString('en-IN', { month: 'short' })}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-baseline justify-between">
                    <h3 className="text-sm font-bold text-gray-900">{t("Select Time Slot")}</h3>
                    {isToday && availableSlots.length > 0 && availableSlots.length < TIME_SLOTS.length && (
                      <span className="text-xs text-amber-800">{t("Same-day from")} {nextFreeSlot}</span>
                    )}
                  </div>
                  {availableSlots.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-4 text-center text-xs text-gray-500">
                      No slots left today — same-day bookings need {MIN_LEAD_MINUTES / 60} hours' notice.
                      Please pick another day.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={t("Select a time slot")}>
                      {availableSlots.map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          aria-pressed={slot === s.label}
                          onClick={() => setSlot(s.label)}
                          className={`min-h-11 rounded-xl border px-2 py-2.5 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${slot === s.label ? 'border-emerald-500 bg-emerald-50 text-emerald-600' : 'border-gray-200 bg-white text-gray-600'}`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === ADDR_STEP && (
              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex items-baseline justify-between">
                    <h3 className="text-sm font-bold text-gray-900">{t("Service Address")}</h3>
                    <span className="text-xs text-gray-600">
                      {selectedAddressId ? 'Editing deselects the saved address' : 'Tap a saved one or add new'}
                    </span>
                  </div>

                  {savedAddressStatus === 'loading' && <p role="status" className="mb-2 text-sm">{t("Loading saved addresses…")}</p>}
                  {savedAddressStatus === 'failed' && (
                    <div className="mb-3">
                      <p role="alert" className="text-sm">{t("Could not load saved addresses. You can still enter an address below.")}</p>
                      <button type="button" className="min-h-11 rounded px-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
                        onClick={() => {
                          setSavedAddressStatus('loading');
                          setSavedAddressAttempt((attempt) => attempt + 1);
                        }}>{t("Retry saved addresses")}</button>
                    </div>
                  )}
                  {savedAddrs.length > 0 && (
                    <div className="space-y-2">
                      {savedAddrs.map((a) => {
                        const selected = selectedAddressId === a.id;
                        const icon = a.label.toLowerCase().includes('work')
                          ? Icons.Building2
                          : a.label.toLowerCase().includes('home')
                            ? Icons.Home
                            : Icons.MapPin;
                        const Icon = icon;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => applySavedAddress(a)}
                            aria-pressed={selected}
                            className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                              selected
                                ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
                                : 'border-gray-200 bg-white hover:border-gray-300'
                            }`}
                          >
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                                selected ? 'bg-[var(--ls-primary)] text-[var(--ls-on-primary)]' : 'bg-gray-100 text-gray-500'
                              }`}
                            >
                              <Icon size={16} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className={`text-xs font-bold ${selected ? 'text-emerald-800' : 'text-gray-900'}`}>{a.label}</p>
                                {a.is_default && (
                                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                                    {t("Default")}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-gray-600">{a.full_address}</p>
                            </div>
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                selected ? 'border-emerald-500 bg-[var(--ls-primary)] text-[var(--ls-on-primary)]' : 'border-gray-300'
                              }`}
                            >
                              {selected && <Icons.Check size={12} strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {savedAddrs.length > 0 && (
                    <div className="my-3 flex items-center gap-3">
                      <span className="h-px flex-1 bg-gray-200" />
                      <span className="text-xs font-bold uppercase tracking-wide text-gray-600">{t("Or add a new address")}</span>
                      <span className="h-px flex-1 bg-gray-200" />
                    </div>
                  )}

                  <AddressForm
                    value={addr}
                    onChange={updateAddr}
                    errors={addrErrors}
                    showErrors={showAddrErrors}
                    onLocate={fetchLocation}
                    locating={locating}
                    locateError={locError}
                  />
                  {showAddrErrors && !addrValid && (
                    <p className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-700">
                      {t("Please complete:")} {missing.join(', ')}
                    </p>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Add Notes / Instructions")}</h3>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder={t("Any specific requirements or instructions for the professional")}
                    className="w-full rounded-xl border border-gray-200 p-3.5 text-sm text-gray-900 placeholder:text-gray-600 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>
            )}

            {step === REVIEW_STEP && (
              <div className="space-y-4">
                <div>
                  <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Choose Payment Method")}</h3>
                  <div className="space-y-2">
                    {PAYMENT_METHODS.map((pm) => {
                      const Icon = (Icons as unknown as Record<string, React.ComponentType<{ size?: number; className?: string }>>)[pm.icon] || Icons.Wallet;
                      const selected = method === pm.key;
                      return (
                        <button
                          key={pm.key}
                          onClick={() => setMethod(pm.key)}
                          className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${selected ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 bg-white'}`}
                        >
                          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${selected ? 'bg-[var(--ls-primary)] text-[var(--ls-on-primary)]' : 'bg-gray-100 text-gray-500'}`}>
                            <Icon size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm font-bold ${selected ? 'text-emerald-700' : 'text-gray-900'}`}>{pm.label}</p>
                            <p className="text-xs text-gray-500">{pm.desc}</p>
                          </div>
                          <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${selected ? 'border-emerald-500' : 'border-gray-300'}`}>
                            {selected && <span className="h-3 w-3 rounded-full bg-emerald-500" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Booking Summary")}</h3>
                  <Card className="space-y-3 p-4">
                    <Row label={t("Service")} value={service.name} />
                    <Row label={t("Professional")} value={picked?.name || 'Auto-assigned'} />
                    <Row label={t("Date")} value={dateLabel} />
                    <Row label={t("Time")} value={slot} />
                    <Row label={t("Address")} value={address} />
                    <Row label={t("Payment")} value={PAYMENT_METHODS.find((pm) => pm.key === method)?.label || method} />
                    {notes && <Row label={t("Notes")} value={notes} />}
                  </Card>
                </div>

                {/* Coupon */}
                <div>
                  <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Apply Coupon")}</h3>
                  {appliedCoupon ? (
                    <Card className="flex items-center gap-3 border-emerald-200 bg-emerald-50/40 p-3.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                        <Icons.TicketPercent size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-emerald-700">{appliedCoupon.code} · {couponLabel(appliedCoupon)}</p>
                        {serverQuote && <p className="text-xs text-gray-500">{t("You saved")} {inr(shownDiscount)}</p>}
                      </div>
                      <button onClick={removeCoupon} className="text-xs font-semibold text-red-400">{t("Remove")}</button>
                    </Card>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <input
                          value={couponCode}
                          onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError(''); }}
                          placeholder={t("Enter coupon code")}
                          className="flex-1 rounded-xl border border-gray-200 px-3.5 py-3 text-sm uppercase placeholder:text-gray-600 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                        />
                        <Button variant="outline" onClick={applyCoupon} disabled={!couponCode.trim()} className="px-5">
                          {t("Apply")}
                        </Button>
                      </div>
                      {couponError && <p className="mt-1.5 text-xs text-red-500">{couponError}</p>}
                      <div className="mt-2 space-y-1.5">
                        {coupons.map((c) => (
                          <button
                            key={c.code}
                            onClick={() => { setCouponCode(c.code); setCouponError(''); }}
                            className="flex w-full items-center gap-2 rounded-lg border border-dashed border-gray-200 p-2.5 text-left"
                          >
                            <Icons.TicketPercent size={15} className="text-emerald-500" />
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-bold text-gray-900">{c.code}</span>
                              {c.note && <span className="ml-1.5 text-xs text-gray-600">· {c.note}</span>}
                              <span className="ml-1.5 text-xs text-gray-500">· {c.description || couponLabel(c)}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Price breakdown */}
                <div>
                  <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Price Breakdown")}</h3>
                  <Card className="space-y-2.5 p-4">
                    <Row
                      label={service.name}
                      value={serverQuote ? inr(serverQuote.basePrice) : '—'}
                    />
                    <Row
                      label={t("Visitation fee")}
                      value={`${inr(visitFee)}${picked ? '' : ' (added at checkout)'}`}
                    />
                    {serverQuote && serverQuote.priorityFee > 0 && (
                      <Row label={t("Priority charge")} value={inr(serverQuote.priorityFee)} />
                    )}
                    {shownDiscount > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-emerald-600">Discount ({appliedCoupon?.code})</span>
                        <span className="text-xs font-bold text-emerald-600">- {inr(shownDiscount)}</span>
                      </div>
                    )}
                    <div className="border-t border-gray-100 pt-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-gray-900">{t("Total Amount")}</span>
                        <span className="text-lg font-bold text-emerald-600">{serverQuote ? inr(serverQuote.total) : '—'}</span>
                      </div>
                      {!serverQuote && <CheckoutQuoteStatus failed={currentQuote !== null} onRetry={() => setQuoteAttempt((value) => value + 1)} />}
                      <p className="mt-1 text-xs text-gray-600">{method === 'cash' ? 'Pay the professional in cash after service' : `You will be redirected to pay securely via ${method === 'upi' ? 'UPI' : method === 'card' ? 'Card' : 'Net Banking'}`}</p>
                    </div>
                  </Card>
                </div>
              </div>
            )}
          </div>
          <aside className="sticky top-0 hidden max-h-[calc(100dvh-14rem)] overflow-auto rounded-3xl border border-[var(--ls-border)] bg-[var(--ls-surface)] shadow-sm lg:block">
            <div className="space-y-4 px-5 pt-5">
              <h2 className="text-lg font-bold">{t("Booking summary")}</h2>
              <div className="rounded-2xl bg-[var(--ls-tint)] p-4 wrap-anywhere">
                <p className="font-bold">{t(service.name)}</p>
                <p className="mt-1 text-sm">{picked?.name ?? t("Match me with a professional")}</p>
              </div>
              {step > WHEN_STEP && <p className="flex items-center gap-2 text-sm"><Icons.Calendar size={17} />{dateLabel} · {slot}</p>}
              {step !== REVIEW_STEP && (
                <div className="space-y-3">
                  <Row label={t("Service")} value={inr(base)} />
                  <Row label={t("Visit fee")} value={inr(visitFee)} />
                  {priorityFee > 0 && <Row label={t("Priority charge")} value={inr(priorityFee)} />}
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--ls-border)] pt-4 font-bold">
                    {t("Estimated total")} <span className="text-xl text-[var(--ls-primary)]">{inr(base + visitFee + priorityFee)}</span>
                  </div>
                </div>
              )}
            </div>
            {actions}
          </aside>
        </div>
      </div>

      <div className="lg:hidden">{actions}</div>
    </div>
  );
};

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-3">
    <span className="text-sm text-gray-500">{label}</span>
    <span className="max-w-[60%] text-right text-sm font-semibold text-gray-900">{value}</span>
  </div>
);
