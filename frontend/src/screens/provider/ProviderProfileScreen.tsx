import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useTranslation } from '@/i18n/language';
import { PushNotificationSetting } from '@/components/PushNotificationSetting';
import { PrivacyNotice } from '@/components/PrivacyNotice';
import * as Icons from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/context/app-context';
import { useProfessionalWithFallback, useReviews, useUnreadNotifications } from '@/hooks';
import { ApiError, api } from '@/services/api';
import { saveServiceRadius } from '@/services/serviceRadius';
import { fetchCurrentLocation, areaFrom } from '@/services/location';
import { TopBar } from '@/components/PhoneShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Card, Spinner, Button, Stars, EmptyState, VerifiedBadge, Avatar } from '@/components/ui';
import { useTheme } from '@/context/ThemeContext';
import { parseStartingPrice } from '@/utils/startingPrice';
import { inr, formatDate } from '@/utils/format';
import { kycStatus, kycDocLabel, KYC_STATUS_LABEL } from '@/utils/kyc';
import type { Category, Professional, Service } from '@/types';
import { usePayouts } from '@/hooks';

type OfferedService = Service & { offered: boolean };

const STALE_BACKEND_HINT =
  'This backend build has no services picker yet. Redeploy the backend (Render), then retry.';

/** A failed load must not be dressed up as "your trade has no services". */
const servicesErrorMessage = (e: unknown) => {
  if (e instanceof ApiError && e.status === 404) return STALE_BACKEND_HINT;
  if (e instanceof ApiError && e.status === 401) return 'Session expired — log in again.';
  return e instanceof Error ? e.message : 'Could not load your services';
};

export const ProviderProfileScreen = () => {
  const { t } = useTranslation();
  const { logout, navigate, providerId } = useApp();
  const { theme, setTheme } = useTheme();
  const { professional: pro, confirmAvailability, loading, reload } = useProfessionalWithFallback(providerId);
  const { reviews, loading: revLoading } = useReviews(pro?.id || null);
  const { reload: reloadPayouts } = usePayouts(pro?.id || null);
  const { unread } = useUnreadNotifications(providerId);
  const [updatingAvail, setUpdatingAvail] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [sheet, setSheet] = useState<'services' | 'pricing' | 'reviews' | 'bank' | 'settings' | null>(null);
  const [bank, setBank] = useState({ bank_account_number: '', bank_ifsc: '', upi_id: '' });
  const [bankLoad, setBankLoad] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [bankAttempt, setBankAttempt] = useState(0);
  const [savingBank, setSavingBank] = useState(false);
  const [bankMsg, setBankMsg] = useState('');
  const [catalog, setCatalog] = useState<OfferedService[]>([]);
  const [tradeSlug, setTradeSlug] = useState('');
  const [trades, setTrades] = useState<Category[]>([]);
  const [loadingTrades, setLoadingTrades] = useState(false);
  const [savingTrade, setSavingTrade] = useState('');
  const [pendingTrade, setPendingTrade] = useState('');
  const [pickingTrade, setPickingTrade] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [savingServices, setSavingServices] = useState(false);
  const [servicesError, setServicesError] = useState('');
  const [priceError, setPriceError] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);
  const [price, setPrice] = useState('');
  const [savedRadius, setSavedRadius] = useState(60);
  const [radius, setRadius] = useState('60');
  const [radiusError, setRadiusError] = useState('');
  const [updatingLoc, setUpdatingLoc] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [savingRadius, setSavingRadius] = useState(false);
  useEffect(() => {
    if (sheet !== 'bank') return;
    let active = true;
    void api.provider.payoutAccount().then((account) => {
      if (!active) return;
      setBank({
        bank_account_number: account.bank_account || '',
        bank_ifsc: account.bank_ifsc || '',
        upi_id: account.bank_upi_id || '',
      });
      setBankLoad('ready');
    }).catch(() => {
      if (active) setBankLoad('failed');
    });
    return () => { active = false; };
  }, [sheet, bankAttempt]);

  const loadServices = useCallback(() => {
    setLoadingServices(true);
    setServicesError('');
    api.provider
      .myServices()
      .then(({ services, category_slug }) => {
        setTradeSlug(category_slug || '');
        setCatalog(services || []);
        setPicked((services || []).filter((s) => s.offered).map((s) => s.id));
      })
      .catch((e) => setServicesError(servicesErrorMessage(e)))
      .finally(() => setLoadingServices(false));
  }, []);

  // Only on identity change: a radius/price save calls reload(), and re-running
  // here would throw away the selection the provider is still editing.
  useEffect(() => {
    if (!pro?.id) return;
    loadServices();
  }, [pro?.id, loadServices]);

  useEffect(() => {
    setPrice(String(pro?.starting_price));
  }, [pro?.starting_price]);

  useEffect(() => {
    const currentRadius = pro?.service_radius_km || 60;
    setSavedRadius(currentRadius);
    setRadius(String(currentRadius));
  }, [pro?.id, pro?.service_radius_km]);

  const loadTrades = useCallback(async () => {
    setLoadingTrades(true);
    try {
      setTrades(await api.catalog.categories());
    } catch {
      setTrades([]);
    } finally {
      setLoadingTrades(false);
    }
  }, []);

  /** Only used when the trade is unset, so a provider is never admin-gated. */
  const pickTrade = async (slug: string) => {
    setSavingTrade(slug);
    setServicesError('');
    try {
      await api.provider.setTrade(slug);
      setPendingTrade('');
      setPickingTrade(false);
      loadServices();
      reload();
    } catch (e) {
      setServicesError(servicesErrorMessage(e));
    } finally {
      setSavingTrade('');
    }
  };

  /** Changing trade drops the old trade's services, so ask before that happens. */
  const requestTrade = (slug: string) => {
    const hasSelection = picked.length > 0 || catalog.some((s) => s.offered);
    if (hasSelection) {
      setPendingTrade(slug);
      return;
    }
    pickTrade(slug);
  };

  if (loading) return <div className="flex flex-1 flex-col bg-gray-50 dark:bg-gray-950"><TopBar title={t("Profile")} showBack={false} /><Spinner className="py-20" /></div>;
  if (!pro)
    return (
      <div className="flex flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-950">
        <TopBar title={t("My Profile")} showBack={false} />
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <Icons.UserPlus size={40} className="text-gray-300 dark:text-gray-600" />
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{t("No provider account found")}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("Sign in or create a provider account to continue.")}</p>
          <Button onClick={() => navigate({ name: 'provider-auth' })}>{t("Sign in as provider")}</Button>
        </div>
      </div>
    );

  const tradeLabel = (tradeSlug || '').replace(/-/g, ' ');
  const savedIds = catalog.filter((s) => s.offered).map((s) => s.id);
  const dirty = picked.length !== savedIds.length || picked.some((id) => !savedIds.includes(id));

  const toggleAvailability = async () => {
    if (updatingAvail) return;
    setUpdatingAvail(true);
    setAvailabilityError('');
    try {
      const updated = await api.provider.setAcceptingJobs(pro.accepting_jobs !== true);
      confirmAvailability(pro.id, updated.accepting_jobs);
    } catch {
      setAvailabilityError('Could not confirm availability. Try again.');
    } finally {
      setUpdatingAvail(false);
    }
  };

  const savePricing = async () => {
    if (savingPrice) return;
    setPriceError('');
    const amount = parseStartingPrice(price);
    if (amount === null) {
      setPriceError('Enter a price with up to two decimal places, such as 149.50.');
      return;
    }
    setSavingPrice(true);
    try {
      await api.provider.updateMe({ starting_price: amount });
      setSheet(null);
      reload();
    } catch (error) {
      setPriceError(error instanceof Error ? error.message : 'Could not update pricing. Please try again.');
    } finally {
      setSavingPrice(false);
    }
  };

  const toggleService = (id: string) => {
    setServicesError('');
    setPicked((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const saveServices = async () => {
    if (!picked.length) {
      setServicesError('Keep at least one service — customers can only book what you offer.');
      return;
    }
    setSavingServices(true);
    setServicesError('');
    try {
      await api.provider.setServices(picked);
      loadServices();
      reload();
      setSheet(null);
    } catch (e) {
      setServicesError(servicesErrorMessage(e));
    } finally {
      setSavingServices(false);
    }
  };

  const updateLocation = async () => {
    if (updatingLoc) return;
    setUpdatingLoc(true);
    setLocationError('');
    try {
      const loc = await fetchCurrentLocation();
      await api.provider.updateMe({
        latitude: loc.latitude,
        longitude: loc.longitude,
        service_area: areaFrom(loc.details) || pro.service_area,
      });
      reload();
    } catch {
      setLocationError('Could not update your location. Try again.');
    } finally {
      setUpdatingLoc(false);
    }
  };

  const saveRadius = async (value: string) => {
    if (savingRadius) return;
    setRadius(value);
    setRadiusError('');
    setSavingRadius(true);
    try {
      const confirmed = await saveServiceRadius(value);
      setSavedRadius(confirmed);
      setRadius(String(confirmed));
    } catch (error) {
      setRadiusError(error instanceof RangeError
        ? 'Enter a service radius from 1 to 999 km.'
        : 'Could not update your service radius. Please try again.');
    } finally {
      setSavingRadius(false);
    }
  };

  const saveBank = async () => {
    if (bankLoad !== 'ready' || savingBank) return;
    setSavingBank(true);
    setBankMsg('');
    try {
      await api.provider.savePayoutAccount(bank);
      setBankMsg('Saved');
      setSheet(null);
      reloadPayouts();
    } catch (e) {
      setBankMsg(e instanceof Error ? e.message : 'Failed');
    } finally {
      setSavingBank(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-950">
      <TopBar
        title={t("My Profile")}
        showBack={false}
        right={
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={t("Toggle theme")}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-amber-300"
          >
            {theme === 'dark' ? <Icons.Sun size={18} /> : <Icons.Moon size={18} />}
          </button>
        }
      />
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar px-5 py-4 dark:bg-gray-950">
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 dark:border-gray-800 dark:bg-gray-900">
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t("Language")}</span>
          <LanguageSwitch className="text-emerald-800 dark:text-emerald-300" />
        </div>
        {/* Profile header */}
        <Card className="flex items-center gap-4 border-gray-100 p-4 shadow-sm dark:border-gray-800">
          <Avatar src={pro.avatar_url} name={pro.name} className="h-16 w-16 rounded-2xl text-lg ring-1 ring-black/5 dark:ring-white/10" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-base font-extrabold tracking-tight text-gray-900 dark:text-gray-100">{pro.name}</p>
              {kycStatus(pro) === 'approved' && <VerifiedBadge />}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">{pro.skills.join(', ')}</p>
            <div className="mt-1 flex items-center gap-1.5">
              <Stars rating={pro.rating} size={12} />
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">{pro.rating}</span>
              <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">{pro.phone || 'No phone linked'}</span>
            </div>
          </div>
        </Card>

        {/* Stats */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatBox icon={<Icons.Briefcase size={16} />} label={t("Experience")} value={`${pro.experience_years} yrs`} />
          <StatBox icon={<Icons.CheckCircle2 size={16} />} label={t("Completed")} value={`${pro.completed_jobs}`} />
          <StatBox icon={<Icons.Star size={16} />} label={t("Reviews")} value={`${pro.reviews_count}`} />
        </div>

        {/* Availability toggle */}
        <Card className="mt-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t("Availability")}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">{t("Accept new booking requests")}</p>
            </div>
            <button
              type="button"
              role="switch"
              onClick={toggleAvailability}
              disabled={updatingAvail}
              aria-label={t("Accept new booking requests")}
              aria-checked={pro.accepting_jobs === true}
              className="flex h-11 w-12 shrink-0 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60"
            >
              <span aria-hidden="true" className={`relative h-7 w-12 rounded-full transition-colors ${pro.accepting_jobs ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-700'}`}>
                <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${pro.accepting_jobs ? 'left-[22px]' : 'left-0.5'}`} />
              </span>
            </button>
          </div>
          {availabilityError && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{availabilityError}</p>}
        </Card>

        {/* KYC / Verification */}
        <KycCard pro={pro} onComplete={reload} />

        {/* Service area = my location + radius */}
        <Card className="mt-3 p-4">
          <div className="flex items-center gap-3">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600">
              <Icons.MapPin size={18} />
              {pro.latitude != null && pro.longitude != null && (
                <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t("My Location")}</p>
              <p className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                {pro.service_area || (pro.latitude != null && pro.longitude != null ? `${pro.latitude.toFixed(4)}, ${pro.longitude.toFixed(4)}` : 'No location set')}
              </p>
            </div>
            <Button variant="outline" onClick={updateLocation} disabled={updatingLoc} className="min-h-11 shrink-0 py-1.5 text-[11px]">
              <Icons.LocateFixed size={12} />
              {updatingLoc ? t("Detecting...") : 'Update'}
            </Button>
          </div>

          {locationError && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{locationError}</p>}

          <div className="mt-4 border-t border-gray-100 pt-3 dark:border-gray-800">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t("Service Radius")}</p>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">{savedRadius} km</span>
            </div>
            <p className="mb-3 text-[11px] text-gray-500 dark:text-gray-400">
              {t("Receive booking requests from customers within this radius of your location.")}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {[10, 25, 50, 75, 100].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => saveRadius(String(n))}
                  disabled={savingRadius}
                  aria-pressed={n === savedRadius}
                  className={`min-h-11 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-60 ${
                    n === savedRadius
                      ? 'border-emerald-500 bg-emerald-500 text-white'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 hover:border-emerald-300'
                  }`}
                >
                  {n} km
                </button>
              ))}
              <form onSubmit={(event) => { event.preventDefault(); void saveRadius(radius); }} className="flex items-center gap-1.5 rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 py-1 pl-3 pr-1.5">
                <input
                  value={radius}
                  disabled={savingRadius}
                  onChange={(e) => setRadius(e.target.value)}
                  inputMode="numeric"
                  placeholder="?"
                  aria-label={t("Custom service radius in km")}
                  className="w-9 text-center text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none"
                />
                <span className="text-[10px] text-gray-400 dark:text-gray-500">km</span>
                <button
                  type="submit"
                  disabled={savingRadius || String(savedRadius) === radius}
                  className="rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-40 dark:focus-visible:ring-offset-gray-900"
                >
                  {savingRadius ? 'Saving…' : 'Set'}
                </button>
              </form>
            </div>
            {radiusError && (
              <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
                {radiusError}
              </p>
            )}
          </div>
        </Card>

        {/* Menu */}
        <div className="mt-4 space-y-2">
          <MenuRow
            icon={<Icons.Wrench size={18} />}
            label={t("Services Offered")}
            value={
              loadingServices
                ? 'loading...'
                : servicesError
                  ? 'unavailable'
                  : `${picked.length} of ${catalog.length}`
            }
            onClick={() => {
              setServicesError('');
              setPickingTrade(false);
              setSheet('services');
              if (!catalog.length) loadTrades();
            }}
          />
          <MenuRow icon={<Icons.Tags size={18} />} label={t("Pricing")} value={inr(pro.starting_price) + '+'} onClick={() => { setPriceError(''); setPrice(String(pro.starting_price)); setSheet('pricing'); }} />
          <MenuRow icon={<Icons.Star size={18} />} label={t("Ratings & Reviews")} value={`${pro.reviews_count}`} onClick={() => setSheet('reviews')} />
          <MenuRow icon={<Icons.Banknote size={18} />} label={t("Bank Details")} value="Withdraw" onClick={() => {
                setBankLoad('loading');
                setBankMsg('');
                setSheet('bank');
              }} />
          <MenuRow icon={<Icons.Settings size={18} />} label={t("Settings")} value="" onClick={() => setSheet('settings')} />
          <MenuRow icon={<Icons.Bell size={18} />} label={t("Notifications")} value={unread > 0 ? `${unread > 9 ? '9+' : unread} new` : ''} onClick={() => navigate({ name: 'notifications' })} />
          <MenuRow icon={<Icons.HeadphonesIcon size={18} />} label={t("Help & Support")} value="" onClick={() => navigate({ name: 'help' })} />
        </div>

        {/* Recent reviews */}
        {reviews.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-sm font-bold text-gray-900 dark:text-gray-100">{t("Recent Reviews")}</h3>
            <div className="space-y-2">
              {reviews.slice(0, 2).map((rev) => (
                <Card key={rev.id} className="p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-900 dark:text-gray-100">{rev.customer_name}</p>
                    <div className="flex items-center gap-1">
                      <Icons.Star size={11} className="fill-amber-400 text-amber-400" />
                      <span className="text-[11px] font-semibold">{rev.rating}</span>
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-gray-600 dark:text-gray-300">{rev.comment}</p>
                </Card>
              ))}
            </div>
          </div>
        )}

        <Button
          variant="outline"
          onClick={logout}
          className="mt-4 w-full text-red-600 dark:text-red-400"
        >
          <Icons.LogOut size={16} /> {t("Logout")}
        </Button>
        <p className="mt-3 text-center text-[10px] text-gray-400 dark:text-gray-500">LuckySeva Provider v1.0.0</p>
      </div>

      {sheet && (
        <div className="absolute inset-0 z-40 flex flex-col bg-gray-50 dark:bg-gray-950">
          <div className="flex items-center gap-3 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-3">
            <button disabled={sheet === 'pricing' && savingPrice} onClick={() => (pickingTrade && catalog.length ? setPickingTrade(false) : setSheet(null))} className="text-gray-400 dark:text-gray-500">
              <Icons.X size={22} />
            </button>
            <p className="flex-1 text-base font-bold text-gray-900 dark:text-gray-100">
              {sheet === 'services'
                ? pickingTrade && catalog.length
                  ? 'Change Trade'
                  : t("Services Offered")
                : sheet === 'pricing' ? t("Pricing") : sheet === 'reviews' ? t("Ratings & Reviews") : sheet === 'bank' ? t("Bank Details") : t("Settings")}
            </p>
            {sheet === 'services' && tradeLabel && !pickingTrade && (
              <button
                onClick={() => { setServicesError(''); setPickingTrade(true); loadTrades(); }}
                className="rounded-full bg-emerald-50 dark:bg-emerald-900/30 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400"
              >
                {tradeLabel}
              </button>
            )}
          </div>
          <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar space-y-3 p-4">
            {sheet === 'services' && (
              loadingServices ? (
                <Spinner className="py-10" />
              ) : servicesError && catalog.length === 0 ? (
                <Card className="p-4 text-center">
                  <Icons.WifiOff size={26} className="mx-auto text-gray-300 dark:text-gray-600" />
                  <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-gray-100">{t("Could not load your services")}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">{servicesError}</p>
                  <Button variant="outline" onClick={loadServices} className="mt-3 w-full">{t("Retry")}</Button>
                </Card>
              ) : pickingTrade || catalog.length === 0 ? (
                /* No trade set (or one the catalogue has nothing for): let the
                   provider pick their own trade here instead of waiting on an
                   admin edit. Once set, only that trade's sub-services appear. */
                loadingTrades ? (
                  <Spinner className="py-10" />
                ) : trades.length === 0 ? (
                  <Card className="p-4 text-center">
                    <Icons.Wrench size={26} className="mx-auto text-gray-300 dark:text-gray-600" />
                    <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-gray-100">{t("Could not load the trades")}</p>
                    <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">{t("Check your connection and try again.")}</p>
                    <Button variant="outline" onClick={loadTrades} className="mt-3 w-full">{t("Retry")}</Button>
                  </Card>
                ) : (
                  <>
                    <Card className="p-3.5">
                      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                        {catalog.length ? 'Change your trade' : 'Which trade do you work in?'}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
                        Pick your trade, then tick only the {tradeSlug ? tradeLabel : 'trade'} sub-services you actually
                        offer. You can change it later.
                      </p>
                    </Card>
                    {servicesError && <p className="text-[11px] font-medium text-red-500">{servicesError}</p>}
                    {trades.map((t) => (
                      <button
                        key={t.slug}
                        type="button"
                        onClick={() => requestTrade(t.slug)}
                        disabled={!!savingTrade}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors disabled:opacity-60 ${
                          t.slug === tradeSlug ? 'border-emerald-200 bg-emerald-50/60 dark:bg-emerald-900/40' : 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900'
                        }`}
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                          style={{ backgroundColor: t.color || '#0ea5e9' }}
                        >
                          {t.name.charAt(0)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{t.name}</p>
                          <p className="truncate text-[11px] text-gray-400 dark:text-gray-500">{t.description}</p>
                        </div>
                        {savingTrade === t.slug ? (
                          <Spinner className="h-4 w-4" />
                        ) : (
                          <Icons.ChevronRight size={16} className="shrink-0 text-gray-300 dark:text-gray-600" />
                        )}
                      </button>
                    ))}
                  </>
                )
              ) : (
                <>
                  <Card className="p-3.5">
                    <p className="text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
                      These are only the {tradeLabel ? tradeLabel.toLowerCase() : 'trade'} services — the trade you
                      signed up with. Turn off the ones you don't do: those requests stop coming to you and customers
                      stop seeing them. Switch trade with the badge above.
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t border-gray-50 pt-3">
                      <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                        {picked.length} of {catalog.length} selected
                      </span>
                      <div className="flex items-center gap-3">
                        <button onClick={() => { setServicesError(''); setPicked(catalog.map((s) => s.id)); }} className="text-[11px] font-semibold text-emerald-600">
                          {t("Select all")}
                        </button>
                        <button onClick={() => { setServicesError(''); setPicked([]); }} className="text-[11px] font-semibold text-gray-400 dark:text-gray-500">
                          {t("Clear")}
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${catalog.length ? (picked.length / catalog.length) * 100 : 0}%` }}
                      />
                    </div>
                  </Card>

                  {catalog.map((svc) => {
                    const on = picked.includes(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => toggleService(svc.id)}
                        className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                          on ? 'border-emerald-200 bg-emerald-50/50 dark:bg-emerald-900/40' : 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            on ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900'
                          }`}
                        >
                          {on && <Icons.Check size={14} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{svc.name}</p>
                          <p className="text-[11px] text-gray-400 dark:text-gray-500">
                            {svc.estimated_duration}
                            {!on && <span className="ml-1 font-medium text-gray-400 dark:text-gray-500">· hidden</span>}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-gray-700 dark:text-gray-200">{inr(svc.starting_price)}</span>
                      </button>
                    );
                  })}

                  {servicesError && <p className="text-[11px] font-medium text-red-500">{servicesError}</p>}

                  <Button onClick={saveServices} disabled={savingServices || !dirty} className="w-full">
                    {savingServices
                      ? 'Saving...'
                      : !picked.length
                        ? 'Save selection'
                        : picked.length === catalog.length
                          ? `Save all ${catalog.length} services`
                          : `Save ${picked.length} of ${catalog.length} services`}
                  </Button>
                  <p className="text-center text-[10px] text-gray-400 dark:text-gray-500">
                    Your profile price updates to the cheapest service you keep.
                  </p>
                </>
              )
            )}

            {sheet === 'pricing' && (
              <>
                <Card className="p-4">
                  <p className="mb-1 text-xs font-semibold text-gray-700 dark:text-gray-200">{t("Starting price (INR)")}</p>
                  <input
                    value={price}
                    disabled={savingPrice}
                    onChange={(e) => setPrice(e.target.value)}
                    inputMode="decimal"
                    className="w-full rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </Card>
                {priceError && <p role="alert" className="text-sm text-red-600">{priceError}</p>}
                <Button onClick={savePricing} disabled={savingPrice} className="w-full">{savingPrice ? 'Saving...' : 'Save Pricing'}</Button>
              </>
            )}
            {sheet === 'bank' && bankLoad === 'loading' && (
              <div role="status"><Spinner className="py-6" /><p className="text-sm">{t("Loading bank details…")}</p></div>
            )}
            {sheet === 'bank' && bankLoad === 'failed' && (
              <div className="space-y-3">
                <p role="alert" className="text-sm">{t("Could not load bank details.")}</p>
                <Button className="min-h-11" onClick={() => {
                  setBankLoad('loading');
                  setBankAttempt((attempt) => attempt + 1);
                }}>{t("Retry")}</Button>
              </div>
            )}
            {sheet === 'bank' && bankLoad === 'ready' && (
              <>
                <Card className="p-4 space-y-3">
                  <div>
                    <p className="mb-1 text-xs font-semibold text-gray-700 dark:text-gray-200">UPI ID</p>
                    <input
                      value={bank.upi_id}
                      onChange={(e) => setBank({ ...bank, upi_id: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-semibold text-gray-700 dark:text-gray-200">{t("Account number")}</p>
                    <input
                      value={bank.bank_account_number}
                      onChange={(e) => setBank({ ...bank, bank_account_number: e.target.value })}
                      className="w-full rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-semibold text-gray-700 dark:text-gray-200">IFSC</p>
                    <input
                      value={bank.bank_ifsc}
                      onChange={(e) => setBank({ ...bank, bank_ifsc: e.target.value.toUpperCase() })}
                      className="w-full rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3 text-sm uppercase focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </Card>
                {bankMsg && <p className="text-[11px] text-gray-500 dark:text-gray-400">{bankMsg}</p>}
                <Button onClick={saveBank} disabled={savingBank} className="w-full">
                  {savingBank ? 'Saving...' : 'Save Bank Details'}
                </Button>
              </>
            )}

            {sheet === 'reviews' && (
              revLoading ? <Spinner className="py-10" /> :
              reviews.length ? reviews.map((rev) => (
                <Card key={rev.id} className="p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-gray-900 dark:text-gray-100">{rev.customer_name}</p>
                    <div className="flex items-center gap-1">
                      <Icons.Star size={11} className="fill-amber-400 text-amber-400" />
                      <span className="text-[11px] font-semibold">{rev.rating}</span>
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-gray-600 dark:text-gray-300">{rev.comment}</p>
                </Card>
              )) : <EmptyState icon={<Icons.Star size={26} />} title={t("No reviews yet")} />)
            }

            {sheet === 'settings' && (
              <>
                <PushNotificationSetting role="provider" />
                <PrivacyNotice role="partner" settings />
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!pendingTrade}
        busy={!!savingTrade}
        title={t("Change your trade?")}
        message={`Switching to ${trades.find((t) => t.slug === pendingTrade)?.name || 'this trade'} will remove the ${tradeLabel || 'current'} services you selected. You can tick the new ones after that.`}
        confirmLabel={t("Change trade")}
        cancelLabel={t("Keep trade")}
        onConfirm={() => pendingTrade && pickTrade(pendingTrade)}
        onCancel={() => setPendingTrade('')}
      />
    </div>
  );
};

const KycCard = ({ pro, onComplete }: { pro: Professional; onComplete: () => void }) => {
  const { language, t } = useTranslation();
  const status = kycStatus(pro);
  const statusTone =
    status === 'approved' ? { text: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/30' }
    : status === 'pending' ? { text: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/30' }
    : status === 'rejected' ? { text: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/30' }
    : { text: 'text-gray-500 dark:text-gray-400', bg: 'bg-gray-100 dark:bg-gray-800' };
  const [open, setOpen] = useState(false);
  const [docType, setDocType] = useState('aadhaar');
  const [docNumber, setDocNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      await api.provider.submitKyc({ doc_type: docType, doc_number: docNumber });
      setOpen(false);
      onComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit verification');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="mt-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${statusTone.bg} ${statusTone.text}`}>
            {status === 'approved' ? <Icons.BadgeCheck size={20} /> : <Icons.ShieldCheck size={20} />}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{t("Verification (KYC)")}</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">{t("Build trust and get the Verified badge")}</p>
          </div>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${statusTone.bg} ${statusTone.text}`}>
          {KYC_STATUS_LABEL[status]}
        </span>
      </div>

      {status === 'approved' && (
        <div className="mt-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-900/40 px-3 py-2.5 text-[11px] text-emerald-700 dark:text-emerald-400">
          You're a verified provider. Customers see the Verified badge on your profile.
          {pro.kyc_doc_number ? ` Document on file: ${kycDocLabel(pro)} (${pro.kyc_doc_number}).` : ''}
        </div>
      )}

      {status === 'pending' && (
        <div className="mt-3 rounded-xl bg-amber-50/60 px-3 py-2.5 text-[11px] text-amber-700 dark:text-amber-400">
          Verification under review. Submitted {pro.kyc_submitted_at ? formatDate(pro.kyc_submitted_at, language) : ''} — {kycDocLabel(pro)}{pro.kyc_doc_number ? ` (${pro.kyc_doc_number})` : ''}.
        </div>
      )}

      {status === 'rejected' && (
        <div className="mt-3 rounded-xl bg-red-50/60 px-3 py-2.5 text-[11px] text-red-600 dark:text-red-400">
          {pro.kyc_review_note ? `Rejected: ${pro.kyc_review_note}` : 'Verification was rejected.'}
        </div>
      )}

      {(status === 'not_submitted' || status === 'rejected' || open) && (
        <div className="mt-3 space-y-3 border-t border-gray-50 pt-3">
          {!open ? (
            <Button variant={status === 'rejected' ? 'secondary' : 'primary'} onClick={() => { setDocNumber(''); setError(''); setOpen(true); }} className="w-full py-2 text-xs">
              {status === 'rejected' ? 'Re-submit documents' : 'Submit documents for verification'}
            </Button>
          ) : (
            <>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-gray-700 dark:text-gray-200">{t("Document type")}</span>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                >
                  <option value="aadhaar">{t("Aadhaar Card")}</option>
                  <option value="pan">{t("PAN Card")}</option>
                  <option value="voter">{t("Voter ID")}</option>
                  <option value="driving">{t("Driving Licence")}</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-gray-700 dark:text-gray-200">{t("Document number")}</span>
                <input
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value.toUpperCase().slice(0, 20))}
                  placeholder="e.g. XXXX XXXX XXXX"
                  className="w-full rounded-xl border border-gray-200 dark:border-gray-700 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              {error && <p className="text-[11px] font-medium text-red-500">{error}</p>}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setOpen(false)} disabled={saving} className="flex-1 py-2 text-xs">
                  {t("Cancel")}
                </Button>
                <Button onClick={submit} disabled={saving || docNumber.trim().length < 6} className="flex-1 py-2 text-xs">
                  {saving ? 'Submitting...' : 'Submit for Review'}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  );
};

const StatBox = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <Card className="flex flex-col items-center p-3 text-center shadow-sm">
    <span className="text-emerald-600 dark:text-emerald-400">{icon}</span>
    <p className="mt-1 text-sm font-bold text-gray-900 dark:text-gray-100">{value}</p>
    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
  </Card>
);

const MenuRow = ({ icon, label, value, onClick }: { icon: React.ReactNode; label: string; value: string; onClick: () => void }) => (
  <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 text-left transition-all hover:border-emerald-100 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-gray-800 dark:bg-gray-900">
    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-50 text-slate-600 dark:bg-gray-800 dark:text-slate-300">{icon}</div>
    <span className="flex-1 text-sm font-medium text-gray-900 dark:text-gray-100">{label}</span>
    {value && <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{value}</span>}
    <Icons.ChevronRight size={16} className="text-gray-300 dark:text-gray-600" />
  </button>
);
