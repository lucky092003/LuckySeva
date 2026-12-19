import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useTranslation } from '@/i18n/language';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarCheck,
  ChevronDown,
  CircleDollarSign,
  Home,
  LayoutGrid,
  Search,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '@/context/app-context';
import type { Role, Screen } from '@/context/app-context';
import { Logo } from '@/components/Logo';
import { NotificationBell } from '@/components/NotificationBell';
import { isNative } from '@/utils/native';

const customerItems: { label: string; icon: typeof Home; screen: Screen; routes: Screen['name'][] }[] = [
  { label: 'Home', icon: Home, screen: { name: 'home' }, routes: ['home'] },
  {
    label: 'Services',
    icon: LayoutGrid,
    screen: { name: 'services' },
    routes: ['services', 'category', 'service', 'professionals', 'professional', 'booking', 'payment'],
  },
  {
    label: 'Bookings',
    icon: CalendarCheck,
    screen: { name: 'bookings' },
    routes: ['bookings', 'tracking', 'booking-success', 'invoice', 'reviews'],
  },
];

const partnerItems: typeof customerItems = [
  { label: 'Requests', icon: BriefcaseBusiness, screen: { name: 'provider-home' }, routes: ['provider-home', 'provider-detail'] },
  { label: 'Bookings', icon: CalendarCheck, screen: { name: 'provider-bookings' }, routes: ['provider-bookings', 'invoice'] },
  { label: 'Earnings', icon: CircleDollarSign, screen: { name: 'provider-earnings' }, routes: ['provider-earnings'] },
];

const screensWithoutNav: Screen['name'][] = ['landing', 'provider-landing', 'auth', 'provider-auth'];
const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';

export const WebTopNav = ({ role }: { role: Role }) => {
  const { t } = useTranslation();
  const { screen, navigate, customer, providerId } = useApp();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const profileId = useId();

  useEffect(() => {
    if (!profileOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  if (isNative || role === 'admin' || screensWithoutNav.includes(screen.name)) return null;

  const partner = role === 'provider';
  const items = partner ? partnerItems : customerItems;
  const showBell = partner ? !!providerId : !!customer;
  const accountName = partner ? t('Partner workspace') : customer?.name || t('Your account');
  const accountInitial = accountName.trim().charAt(0).toUpperCase() || 'L';
  const accountActive = (partner
    ? ['provider-profile', 'help']
    : ['profile', 'addresses', 'favourites', 'help', 'refunds', 'notifications']
  ).includes(screen.name);

  const openScreen = (next: Screen) => {
    setProfileOpen(false);
    navigate(next);
  };

  return (
    <header className="relative z-40 hidden shrink-0 border-b border-[#dce5df] bg-white/95 lg:block dark:border-gray-800 dark:bg-gray-950">
      <nav
        aria-label={partner ? t("Partner navigation") : t("Customer navigation")}
        className="web-app-frame web-app-navbar grid h-[72px] w-full grid-cols-[1fr_auto_1fr] items-center gap-4"
      >
        <button
          type="button"
          onClick={() => openScreen(items[0].screen)}
          aria-label={partner ? t("LuckySeva Partner home") : t("LuckySeva home")}
          className={`flex w-fit items-center gap-2.5 rounded-lg text-left ${focusRing}`}
        >
          <Logo size={36} className="rounded-[10px]" />
          <span>
            <span className="block text-lg leading-tight font-extrabold tracking-[-0.05em] text-slate-950 dark:text-gray-100">
              Lucky<span className="text-orange-600 dark:text-orange-400">Seva</span>
            </span>
            {partner && <span className="block text-xs leading-tight font-semibold text-slate-500 dark:text-slate-400">{t("Partner")}</span>}
          </span>
        </button>

        <div className="flex items-center gap-1 rounded-xl bg-[#eff3f0] p-1 dark:bg-gray-900">
          {items.map(({ label, icon: Icon, screen: target, routes }) => {
            const active = routes.includes(screen.name);
            return (
              <button
                key={label}
                type="button"
                onClick={() => openScreen(target)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors ${focusRing} ${active
                  ? 'bg-white text-emerald-800 shadow-[0_1px_3px_rgba(14,48,26,0.12)] dark:bg-gray-800 dark:text-emerald-300'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-gray-800/75 dark:hover:text-white'
                }`}
              >
                <Icon size={17} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                {t(label)}
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 items-center justify-end gap-2 xl:gap-3">
          {!partner && screen.name !== 'home' && screen.name !== 'search' && (
            <button
              type="button"
              aria-label={t("Search home services")}
              onClick={() => openScreen({ name: 'search' })}
              className={`flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#dce5df] px-2.5 text-sm font-semibold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 xl:px-3.5 dark:border-gray-800 dark:text-slate-300 dark:hover:border-emerald-700 dark:hover:bg-emerald-950 ${focusRing}`}
            >
              <Search size={17} aria-hidden="true" />
              <span className="hidden xl:inline">{t("Search")}</span>
            </button>
          )}
          <LanguageSwitch className="text-slate-700 dark:text-slate-200" />
          {showBell && <NotificationBell />}

          <div className="relative shrink-0" ref={profileRef}>
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setProfileOpen((value) => !value)}
              aria-label={t(partner ? 'Open partner profile' : 'Open account profile')}
              aria-expanded={profileOpen}
              aria-controls={profileOpen ? profileId : undefined}
              className={`flex h-10 items-center gap-1.5 rounded-lg border p-1 pr-2 text-slate-500 transition-colors ${focusRing} ${profileOpen || accountActive
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300'
                : 'border-[#dce5df] hover:border-emerald-300 hover:text-emerald-800 dark:border-gray-800 dark:text-slate-300 dark:hover:border-emerald-700'
              }`}
            >
              <span className="grid size-7 place-items-center rounded-md bg-[#124d37] text-xs font-bold text-white">
                {partner ? <BriefcaseBusiness size={14} aria-hidden="true" /> : accountInitial}
              </span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>

            {profileOpen && (
              <div id={profileId} className="absolute right-0 top-full mt-3 w-72 overflow-hidden rounded-xl border border-[#dce5df] bg-white text-slate-900 shadow-[0_16px_40px_rgba(18,40,27,0.16)] dark:border-gray-800 dark:bg-gray-900 dark:text-slate-100">
                <div className="px-4 py-4">
                  <p className="truncate text-sm font-bold">{accountName}</p>
                  {!partner && customer && (
                    <div className="mt-1 space-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {customer.phone && <p className="truncate">{customer.phone}</p>}
                      {customer.email && <p className="truncate">{customer.email}</p>}
                      {customer.location && <p className="truncate">{customer.location}</p>}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openScreen(partner ? { name: 'provider-profile' } : { name: 'profile' })}
                  className="flex min-h-11 w-full items-center justify-between gap-2 border-t border-gray-100 px-4 text-left text-sm font-semibold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-emerald-600 dark:border-gray-800 dark:text-emerald-300 dark:hover:bg-emerald-950"
                >
                  {t("View full profile")}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
};
