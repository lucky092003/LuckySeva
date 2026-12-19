import { useTranslation } from '@/i18n/language';
import * as Icons from 'lucide-react';
import { useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { PayoutAccountNotice } from './PayoutAccountNotice';
import { EarningsHistoryError } from './EarningsHistoryError';
import { useApp } from '@/context/app-context';
import { useProviderBookings, useProfessionalWithFallback, usePayouts } from '@/hooks';
import { api } from '@/services/api';
import { TopBar } from '@/components/PhoneShell';
import { Card, Spinner, Button, EmptyState } from '@/components/ui';
import { inr, formatDate } from '@/utils/format';
import { canRequestWithdrawal, parseWithdrawalAmount } from '@/utils/withdrawalEligibility';
import { payoutCancellationFailure } from '@/utils/payoutCancellation';
import type { Booking, Payout } from '@/types';

const DAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_KEYS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type Period = 'week' | 'month' | 'year';
type PayoutAccount = { bank_account: string | null; bank_upi_id: string | null; bank_ifsc?: string | null };

export function WithdrawalAmount({ amount, available, onAmountChange }: {
  amount: string;
  available: number | null;
  onAmountChange: (amount: string) => void;
}) {
  const { t } = useTranslation();
  const invalidAmount = amount.trim() !== '' && !Number.isFinite(parseWithdrawalAmount(amount));

  return (
    <div className="mt-4 rounded-2xl bg-white dark:bg-gray-900 p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <label htmlFor="withdraw-amount" className="text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t("Amount")}
        </label>
        <span className="text-xs text-gray-400 dark:text-gray-500">
          {t("Available")} <span className="font-bold text-gray-900 dark:text-gray-100">{available === null ? '—' : inr(available)}</span>
        </span>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span className="text-2xl font-extrabold text-gray-400 dark:text-gray-500">₹</span>
        <input
          id="withdraw-amount"
          type="text"
          inputMode="decimal"
          aria-invalid={invalidAmount || undefined}
          aria-describedby={invalidAmount ? 'withdraw-amount-error' : undefined}
          value={amount}
          onChange={(event) => onAmountChange(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100 outline-none"
        />
        <button
          type="button"
          disabled={available === null}
          onClick={() => {
            if (available !== null) onAmountChange(available.toFixed(2));
          }}
          className="shrink-0 rounded-full bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1.5 text-[11px] font-bold text-emerald-600 disabled:opacity-50"
        >
          {t("Full")}
        </button>
      </div>
      {invalidAmount && (
        <p id="withdraw-amount-error" className="mt-2 text-xs text-red-700 dark:text-red-300">
          {t("Enter a valid amount with up to two decimal places.")}
        </p>
      )}
    </div>
  );
}

export const ProviderEarningsScreen = () => {
  const { language, t } = useTranslation();
  const { providerId, navigate } = useApp();
  const { professional } = useProfessionalWithFallback(providerId);
  const { bookings, loading, loadFailed, reload: reloadHistory } = useProviderBookings(professional?.id || null, 'completed');
  const { payouts, balance, loading: payoutsLoading, reload: reloadPayouts } = usePayouts(professional?.id || null);
  const [showStatement, setShowStatement] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancellationError, setCancellationError] = useState('');
  const [period, setPeriod] = useState<Period>('week');

  /* Withdraw sheet: details → amount → instant transfer → receipt. */
  const [showWithdraw, setShowWithdraw] = useState(false);
  const withdrawDialog = useRef<HTMLDialogElement>(null);
  const withdrawOpener = useRef<HTMLElement | null>(null);
  const withdrawTitleId = useId();
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountLoadFailed, setAccountLoadFailed] = useState(false);
  const accountRequest = useRef(0);
  const [account, setAccount] = useState<PayoutAccount | null>(null);
  const [amount, setAmount] = useState('');
  const [phase, setPhase] = useState<'form' | 'sending' | 'done'>('form');
  const [result, setResult] = useState<Payout | null>(null);
  const [selectedBar, setSelectedBar] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const sending = phase === 'sending';

  const historyReady = !loading && !loadFailed;
  const completed = bookings.filter((b) => b.status === 'completed');
  const totalEarnings = completed.reduce((s, b) => s + Number(b.provider_earnings ?? b.total_amount), 0);
  const withdrawn = balance?.settled ?? 0;
  const available = balance?.available ?? 0;
  const onHold = balance?.onHold ?? 0;
  const hasPendingWithdraw = payouts.some((p) => p.status === 'requested' || p.status === 'approved');
  const balanceReady = !payoutsLoading && balance !== null;
  const canOpenWithdrawal = balanceReady && available > 0 && !sending && !hasPendingWithdraw;
  const availableDisplay = balanceReady ? inr(available) : '—';

  const startOfWeek = (d: Date) => {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const monday = new Date(day);
    monday.setDate(day.getDate() - ((day.getDay() + 6) % 7));
    return monday;
  };
  const weekStart = startOfWeek(new Date());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const thisWeek = completed
    .filter((b) => {
      const d = new Date(b.scheduled_date + 'T00:00:00');
      return d >= weekStart && d < weekEnd;
    })
    .reduce((s, b) => s + Number(b.provider_earnings ?? b.total_amount), 0);

  const avgRating = professional?.rating || 0;

  const now = new Date();
  const thisMonth = completed
    .filter((b) => {
      const d = new Date(b.scheduled_date + 'T00:00:00');
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((s, b) => s + Number(b.provider_earnings ?? b.total_amount), 0);

  const thisYear = completed
    .filter((b) => {
      const d = new Date(b.scheduled_date + 'T00:00:00');
      return d.getFullYear() === now.getFullYear();
    })
    .reduce((s, b) => s + Number(b.provider_earnings ?? b.total_amount), 0);

  const weekMap = new Map<string, number>();
  DAY_KEYS.forEach((d) => weekMap.set(d, 0));
  completed.forEach((b) => {
    const d = new Date(b.scheduled_date + 'T00:00:00');
    const isThisWeek = d >= weekStart && d < weekEnd;
    if (isThisWeek) {
      const day = d.getDay();
      const key = DAY_KEYS[(day + 6) % 7];
      weekMap.set(key, (weekMap.get(key) || 0) + Number(b.provider_earnings ?? b.total_amount));
    }
  });
  const chartData = DAY_KEYS.map((d) => ({ label: d, amount: weekMap.get(d) || 0 }));

  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayMap = new Map<number, number>();
  for (let i = 1; i <= daysInMonth; i++) dayMap.set(i, 0);
  completed.forEach((b) => {
    const d = new Date(b.scheduled_date + 'T00:00:00');
    if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
      dayMap.set(d.getDate(), (dayMap.get(d.getDate()) || 0) + Number(b.provider_earnings ?? b.total_amount));
    }
  });
  const monthData = Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => ({
    label: String(d),
    amount: dayMap.get(d) || 0,
  }));

  const yearMap = new Map<string, number>();
  MONTH_KEYS.forEach((m) => yearMap.set(m, 0));
  completed.forEach((b) => {
    const d = new Date(b.scheduled_date + 'T00:00:00');
    if (d.getFullYear() === now.getFullYear()) {
      const key = MONTH_KEYS[d.getMonth()];
      yearMap.set(key, (yearMap.get(key) || 0) + Number(b.provider_earnings ?? b.total_amount));
    }
  });
  const yearData = MONTH_KEYS.map((m) => ({ label: m, amount: yearMap.get(m) || 0 }));

  const prevWeekStart = new Date(weekStart);
  prevWeekStart.setDate(prevWeekStart.getDate() - 7);
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 1);
  const prevYear = new Date(now.getFullYear() - 1, 0, 1);
  const thisYearEnd = new Date(now.getFullYear(), 0, 1);

  const inRange = (b: Booking, from: Date, to: Date) => {
    const d = new Date(b.scheduled_date + 'T00:00:00');
    return d >= from && d < to;
  };
  const sumRange = (from: Date, to: Date) =>
    completed.filter((b) => inRange(b, from, to)).reduce((s, b) => s + Number(b.provider_earnings ?? b.total_amount), 0);

  const periodTotal = period === 'week' ? thisWeek : period === 'month' ? thisMonth : thisYear;
  const prevPeriodTotal =
    period === 'week'
      ? sumRange(prevWeekStart, weekStart)
      : period === 'month'
      ? sumRange(prevMonthDate, prevMonthEnd)
      : sumRange(prevYear, thisYearEnd);
  const trendPct = prevPeriodTotal > 0 ? Math.round(((periodTotal - prevPeriodTotal) / prevPeriodTotal) * 100) : null;
  const isPositiveTrend = trendPct === null ? true : trendPct >= 0;

  /* Round the axis max UP to a clean number so the bars keep a correct scale */
  const niceMax = (m: number) => {
    if (m <= 100) return 100;
    const pow = Math.pow(10, Math.floor(Math.log10(m)));
    for (const f of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
      if (f * pow >= m) return f * pow;
    }
    return 10 * pow;
  };

  /* Week → per-day bars | Month → per-date bars (full month) | Year → per-month bars */
  const chartBars = period === 'week' ? chartData : period === 'month' ? monthData : yearData;
  const periodMax = niceMax(
    Math.max(100, ...chartBars.map((d) => d.amount))
  );

  const periodLabel = period === 'week' ? 'This Week' : period === 'month' ? 'This Month' : 'This Year';

  const maxBarAmount = Math.max(...chartBars.map((d) => d.amount));
  const bestBar = chartBars.reduce((a, b) => (b.amount > a.amount ? b : a), chartBars[0]);
  const avgPerBar = Math.round(chartBars.reduce((s, d) => s + d.amount, 0) / chartBars.length);

  const todayDate = now.getDate();
  const todayMonth = now.getMonth();

  const openWithdraw = () => {
    if (!canOpenWithdrawal) return;
    const dialog = withdrawDialog.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      withdrawOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.setAttribute('open', '');
      dialog.querySelector('button')?.focus();
    }
    setShowWithdraw(true);
    setPhase('form');
    setResult(null);
    setErrorMessage('');
    setAmount(available.toFixed(2));
    void loadPayoutAccount();
  };

  const closeWithdraw = () => {
    const dialog = withdrawDialog.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      setShowWithdraw(false);
      withdrawOpener.current?.focus();
      withdrawOpener.current = null;
    }
  };

  const handleWithdrawKeys = (event: KeyboardEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    if (event.key === 'Escape' && typeof dialog.showModal !== 'function') {
      event.preventDefault();
      closeWithdraw();
      return;
    }
    if (event.key !== 'Tab') return;
    const stops = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]'))
      .filter((element) => element.getClientRects().length > 0);
    const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
    if (document.activeElement === edge) {
      event.preventDefault();
      (event.shiftKey ? stops[stops.length - 1] : stops[0])?.focus();
    }
  };

  const loadPayoutAccount = async () => {
    const request = ++accountRequest.current;
    setAccount(null);
    setAccountLoadFailed(false);
    setAccountLoading(true);
    try {
      const destination = await api.provider.payoutAccount();
      if (request !== accountRequest.current) return;
      setAccount(destination?.bank_account || destination?.bank_upi_id ? destination : null);
    } catch {
      if (request === accountRequest.current) setAccountLoadFailed(true);
    } finally {
      if (request === accountRequest.current) setAccountLoading(false);
    }
  };

  const hasUpi = Boolean(account?.bank_upi_id);
  const hasBank = Boolean(account?.bank_account) && Boolean(account?.bank_ifsc);
  const hasDestination = hasUpi || hasBank;

  const value = parseWithdrawalAmount(amount);
  const canSubmitWithdrawal = canRequestWithdrawal(value, {
    balanceReady,
    hasDestination,
    hasPendingWithdraw,
    sending,
  });

  const withdraw = async () => {
    if (!canSubmitWithdrawal) return;
    setPhase('sending');
    setErrorMessage('');
    try {
      const payout = await api.provider.requestPayout(value);
      if (payout.status === 'failed') throw new Error(payout.note || 'Withdrawal failed');
      setResult(payout);
      setPhase('done');
      reloadPayouts();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'The withdrawal status could not be confirmed.');
      reloadPayouts();
      setPhase('form');
    }
  };

  const cancelWithdrawal = async (id: string) => {
    setCancellingId(id);
    setCancellationError('');
    try {
      await api.provider.cancelPayout(id);
      reloadPayouts();
    } catch (error) {
      const failure = payoutCancellationFailure(error);
      setCancellationError(failure.message);
      if (failure.refreshStatement) reloadPayouts();
    } finally {
      setCancellingId(null);
    }
  };

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const stats = [
    { label: 'Available Balance', value: availableDisplay, icon: Icons.Wallet, grad: 'from-emerald-500 to-teal-600', highlight: true },
    { label: 'This Week', value: historyReady ? inr(thisWeek) : '—', icon: Icons.TrendingUp, grad: 'from-sky-500 to-blue-600', highlight: false },
    { label: 'Total Earned', value: historyReady ? inr(totalEarnings) : '—', icon: Icons.IndianRupee, grad: 'from-violet-500 to-purple-600', highlight: false },
    { label: 'Jobs Done', value: historyReady ? completed.length : '—', icon: Icons.CheckCircle2, grad: 'from-amber-500 to-orange-600', highlight: false },
  ];

  const payoutStatus = payoutsLoading ? (
    <p role="status" className="text-sm text-gray-700 dark:text-gray-200">{t("Loading balance and withdrawals…")}</p>
  ) : balance === null ? (
    <div className="space-y-2">
      <p role="alert" className="text-sm font-semibold text-gray-800 dark:text-gray-100">
        {t("Could not load your balance and withdrawals.")}
      </p>
      <button
        type="button"
        onClick={reloadPayouts}
        className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
      >
        {t("Retry balance")}
      </button>
    </div>
  ) : null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-gray-50 dark:bg-gray-950">
      <TopBar
        title={t("Earnings")}
        showBack={false}
        right={
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 dark:text-slate-400 lg:block">{today}</span>
            <Button variant="outline" onClick={() => setShowStatement(true)} ariaLabel="View earnings statement" className="gap-1.5 px-2.5 py-1.5 text-xs">
              <Icons.FileText size={13} />
            </Button>
            <Button onClick={openWithdraw} disabled={!canOpenWithdrawal} className="gap-1.5 px-2.5 py-1.5 text-xs">
              <Icons.ArrowDownToLine size={13} /> {sending ? '...' : hasPendingWithdraw ? t("Pending") : t("Withdraw")}
            </Button>
          </div>
        }
      />

      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar lg:p-6">
        {/* Mobile: Balance card | Desktop: Stats grid */}
        <div className="lg:mb-6">
          {/* Mobile Balance Card */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-600 p-5 text-white shadow-lg shadow-emerald-900/15 lg:hidden">
            <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10" />
            <div className="relative">
              <p className="text-sm text-white/80">{t("Available Balance")}</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight">{availableDisplay}</p>
              {balanceReady && hasPendingWithdraw && <p className="mt-1 text-[11px] text-white/80">Withdrawal of {inr(onHold)} requested — processing</p>}
              <div className="mt-4 flex gap-2">
                <Button variant="secondary" onClick={openWithdraw} disabled={!canOpenWithdrawal} className="flex-1 bg-white/20 py-2.5 text-xs hover:bg-white/30">
                  {sending ? 'Requesting...' : <><Icons.ArrowDownToLine size={15} /> {hasPendingWithdraw ? 'Withdrawal Pending' : t("Withdraw")}</>}
                </Button>
                <Button variant="secondary" onClick={() => setShowStatement(true)} className="flex-1 bg-white/20 py-2.5 text-xs hover:bg-white/30">
                  <Icons.FileText size={15} /> {t("Statement")}
                </Button>
              </div>
            </div>
          </div>

          {/* Desktop Stats Grid */}
          <div className="hidden lg:grid lg:grid-cols-4 lg:gap-4 xl:gap-5">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <Card key={s.label} className={`group relative overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${s.highlight ? 'border-0 bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25' : 'shadow-sm hover:shadow-lg dark:border-gray-800'}`}>
                  {/* Decorative circle */}
                  <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full ${s.highlight ? 'bg-white/10' : 'bg-gray-50 dark:bg-gray-800'} transition-transform duration-300 group-hover:scale-110`} />
                  <div className="relative">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${s.grad} text-white shadow-lg shadow-gray-200/50`}>
                      <Icon size={20} />
                    </div>
                    <p className={`mt-4 text-2xl font-extrabold tracking-tight ${s.highlight ? 'text-white' : 'text-gray-900 dark:text-gray-100'}`}>{s.value}</p>
                    <p className={`mt-0.5 text-xs font-medium ${s.highlight ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'}`}>{t(s.label)}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        {!showStatement && !showWithdraw && payoutStatus && <Card className="m-3 p-4 lg:mx-0 lg:mt-0">{payoutStatus}</Card>}

        {/* Chart + Transaction History */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-8 lg:gap-5">
          {/* Earnings Chart - 60% */}
          {loading || loadFailed ? (
            <Card className="p-4 lg:col-span-5">
              {loading ? <Spinner className="py-8" /> : <EarningsHistoryError onRetry={reloadHistory} />}
            </Card>
          ) : (
          <Card className="relative overflow-hidden p-4 shadow-md transition-all duration-300 hover:shadow-lg lg:col-span-5">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{t("Earnings Overview")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{periodLabel}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-extrabold leading-tight tracking-tight text-gray-900 dark:text-gray-100">{inr(periodTotal)}</p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {trendPct === null ? (
                    'no data to compare'
                  ) : (
                    <span className={isPositiveTrend ? 'font-bold text-emerald-600' : 'font-bold text-red-500'}>
                      {trendPct >= 0 ? '+' : ''}
                      {trendPct}% vs prev {period}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Period Tabs */}
            <div className="mb-4 flex rounded-xl bg-gray-100 dark:bg-gray-800 p-1">
              {(['week', 'month', 'year'] as Period[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={period === p}
                  onClick={() => { setPeriod(p); setSelectedBar(null); }}
                  className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold capitalize transition-all ${
                    period === p ? 'bg-white dark:bg-gray-900 text-emerald-600 shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            {maxBarAmount > 0 ? (
              <>
                {/* Vertical Bar Chart (Column Chart) */}
                <div key={period} className="flex min-w-0">
                  <div className="min-w-0 flex-1">
                    {/* Bars */}
                    <div className="relative h-40">
                      <div aria-hidden="true" className={`absolute inset-0 flex items-end ${period === 'month' ? 'gap-px' : 'gap-1.5'}`}>
                        {chartBars.map(({ label, amount }, idx) => {
                          const isToday =
                            period === 'week'
                              ? idx === (now.getDay() + 6) % 7
                              : period === 'month'
                              ? Number(label) === todayDate
                              : idx === todayMonth;
                          const isBest = amount === maxBarAmount && amount > 0 && !isToday;
                          const heightPct = amount > 0 ? Math.max(4, Math.round((amount / periodMax) * 100)) : 0;

                          return (
                            <div key={label} onClick={() => setSelectedBar(label)} className={`relative flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end rounded-t-md ${selectedBar === label ? 'bg-emerald-100 dark:bg-emerald-950' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`}>
                              {/* Column bar (only for days/dates/months with earnings) */}
                              {amount > 0 && (
                                <div
                                  className={`bar-rise w-full max-w-7 rounded-t-md ${
                                    isToday
                                      ? 'bg-gradient-to-t from-emerald-600 via-emerald-500 to-emerald-400 shadow-md shadow-emerald-300'
                                      : isBest
                                      ? 'bg-gradient-to-t from-emerald-500 to-teal-400 shadow-md shadow-emerald-200'
                                      : 'bg-gradient-to-t from-emerald-400/80 to-emerald-300/80'
                                  }`}
                                  style={{
                                    height: `${heightPct}%`,
                                    animationDelay: `${Math.min(idx * 30, 500)}ms`,
                                  }}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* X-axis labels */}
                    <div className={`mt-1.5 flex ${period === 'month' ? 'gap-px' : 'gap-1.5'}`}>
                      {chartBars.map(({ label }, idx) => {
                        const isToday =
                          period === 'week'
                            ? idx === (now.getDay() + 6) % 7
                            : period === 'month'
                            ? Number(label) === todayDate
                            : idx === todayMonth;
                        const showLabel =
                          period !== 'month' || idx === 0 || idx === chartBars.length - 1 || Number(label) % 5 === 0 || isToday;
                        return (
                          <span
                            key={label}
                            className={`min-w-0 flex-1 truncate text-center text-[10px] leading-none ${
                              isToday ? 'font-bold text-emerald-600' : 'text-gray-400 dark:text-gray-500'
                            }`}
                          >
                            {showLabel ? label : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                  <label htmlFor="earnings-chart-period" className="font-semibold text-gray-700 dark:text-gray-200">Earnings by {period === 'year' ? 'month' : 'day'}</label>
                  <select
                    id="earnings-chart-period"
                    value={selectedBar ?? ''}
                    onChange={(event) => setSelectedBar(event.target.value || null)}
                    className="min-h-11 rounded-lg border border-gray-300 bg-white px-2 text-gray-800 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                  >
                    <option value="">Choose a {period === 'year' ? 'month' : 'day'}</option>
                    {chartBars.map(({ label }) => (
                      <option key={label} value={label}>{period === 'month' ? `${MONTH_KEYS[todayMonth]} ${label}` : label}</option>
                    ))}
                  </select>
                  <output htmlFor="earnings-chart-period" className="font-bold text-emerald-800 dark:text-emerald-300">
                    {selectedBar && inr(chartBars.find(({ label }) => label === selectedBar)?.amount ?? 0)}
                  </output>
                </div>

                {/* Chart footer: best day & daily average */}
                <div className="mt-4 flex items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-2.5 text-[10px]">
                  <span className="text-gray-400 dark:text-gray-500">
                    <span className="font-bold text-emerald-600">
                      {period === 'month' ? `Day ${bestBar.label}` : bestBar.label}
                    </span>{' '}
                    earned the most
                  </span>
                  <span className="text-gray-400 dark:text-gray-500">
                    Avg <span className="font-bold text-gray-900 dark:text-gray-100">{inr(avgPerBar)}</span>/{period === 'year' ? 'mo' : 'day'}
                  </span>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-gray-700 dark:text-gray-200">
                {t("No earnings for this period.")}
              </p>
            )}
          </Card>
          )}

          {/* Quick Stats - 40% */}
          <Card className="relative overflow-hidden p-4 shadow-md transition-all duration-300 hover:shadow-lg lg:col-span-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{t("Performance")}</h3>
            <p className="text-[10px] text-gray-400 dark:text-gray-500">{t("Key metrics")}</p>
            <div className="mt-4 space-y-2">
              {[
                { icon: Icons.CheckCircle2, label: 'Jobs Completed', value: historyReady ? completed.length : '—', bg: 'bg-emerald-50 dark:bg-emerald-900/30', text: 'text-emerald-600' },
                { icon: Icons.Star, label: 'Avg. Rating', value: avgRating ? avgRating.toFixed(1) : '—', bg: 'bg-amber-50 dark:bg-amber-900/30', text: 'text-amber-600' },
                { icon: Icons.ArrowDownToLine, label: 'Withdrawn', value: balanceReady ? inr(withdrawn) : '—', bg: 'bg-violet-50 dark:bg-violet-900/30', text: 'text-violet-600' },
                { icon: Icons.Wallet, label: 'Available', value: availableDisplay, bg: 'bg-sky-50 dark:bg-sky-900/30', text: 'text-sky-600' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="group flex items-center justify-between rounded-lg p-2.5 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800">
                    <div className="flex items-center gap-2.5">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${item.bg}`}>
                        <Icon size={16} className={item.text} />
                      </div>
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-300">{t(item.label)}</span>
                    </div>
                    <span className="text-sm font-bold text-gray-900 dark:text-gray-100">{item.value}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Transaction History */}
        <div className="mt-4 lg:mt-6">
          <h3 className="mb-3 text-sm font-bold text-gray-900 dark:text-gray-100 lg:text-base">{t("Recent Transactions")}</h3>
          {loading ? (
            <Spinner className="py-8" />
          ) : loadFailed ? (
            <p className="text-sm text-gray-600 dark:text-gray-400">{t("Transaction history is unavailable.")}</p>
          ) : completed.length === 0 ? (
            <Card className="p-8 text-center shadow-md">
              <EmptyState icon={<Icons.Wallet size={32} />} title={t("No earnings yet")} subtitle="Complete jobs to start earning." />
            </Card>
          ) : (
            <Card className="overflow-hidden shadow-md">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 text-[10px] uppercase tracking-wider text-gray-400 dark:text-gray-500">
                      <th className="px-5 py-3.5 font-semibold">{t("Service")}</th>
                      <th className="px-5 py-3.5 font-semibold">{t("Customer")}</th>
                      <th className="px-5 py-3.5 font-semibold hidden md:table-cell">{t("Date")}</th>
                      <th className="px-5 py-3 font-semibold">{t("Amount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {completed.slice(0, 10).map((b, i) => (
                      <tr key={b.id} className={`group transition-colors hover:bg-emerald-50/30 dark:hover:bg-emerald-900/30 ${i !== completed.slice(0, 10).length - 1 ? 'border-b border-gray-50 dark:border-gray-800' : ''}`}>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-gray-900 dark:text-gray-100">{b.service_name}</p>
                        </td>
                        <td className="px-5 py-4 text-gray-500 dark:text-gray-400">{b.customer_name}</td>
                        <td className="px-5 py-4 text-gray-400 dark:text-gray-500 hidden md:table-cell">{formatDate(b.scheduled_date, language)}</td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="rounded-full bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1.5 text-sm font-bold text-emerald-600">+{inr(b.provider_earnings ?? b.total_amount)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </div>

      <dialog
        ref={withdrawDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={withdrawTitleId}
        onClose={() => setShowWithdraw(false)}
        onKeyDown={handleWithdrawKeys}
        className="fixed inset-0 z-40 m-0 hidden h-full max-h-none w-full max-w-none flex-col overflow-hidden bg-gray-50 [&[open]]:flex supports-[height:100dvh]:h-dvh dark:bg-gray-950"
      >
          <div className="flex items-center gap-3 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 pt-[max(0.75rem,var(--safe-area-top))]">
            <button type="button" onClick={closeWithdraw} className="grid size-11 place-items-center rounded-lg text-gray-500 focus-visible:outline-2 focus-visible:outline-emerald-700 dark:text-gray-400 dark:focus-visible:outline-emerald-300" aria-label={t("Close withdraw sheet")}>
              <Icons.X size={22} />
            </button>
            <h2 id={withdrawTitleId} className="flex-1 text-base font-bold text-gray-900 dark:text-gray-100">
              {phase === 'done' ? (result?.status === 'approved' ? 'Transfer processing' : 'Transfer complete') : 'Withdraw money'}
            </h2>
            {phase === 'form' && (
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-900/30 px-2.5 py-1 text-[10px] font-bold text-emerald-600">
                {t("Instant · No approval")}
              </span>
            )}
          </div>

          <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar p-4">
            {phase === 'done' && result ? (
              /* ---------- Receipt ---------- */
              <div className="flex flex-1 flex-col items-center justify-center py-6">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40">
                  <Icons.Check size={32} className="text-emerald-600" strokeWidth={3} />
                </div>
                <p className="mt-4 text-3xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">{inr(result.amount)}</p>
                <p className="mt-1 text-sm font-semibold text-emerald-600">
                  {result.status === 'approved' ? 'Processing transfer to' : 'Sent to'} {result.method === 'upi' ? 'your UPI' : 'your bank account'}
                </p>
                {result.settlement_ref && (
                  <p className="mt-4 w-full max-w-xs break-all rounded-xl bg-white dark:bg-gray-900 px-4 py-3 text-center text-xs shadow-sm">
                    <span className="text-gray-400 dark:text-gray-500">Reference · </span>
                    <span className="font-semibold text-gray-900 dark:text-gray-100">{result.settlement_ref}</span>
                  </p>
                )}
                {result.note && (
                  <p className="mt-3 max-w-xs text-center text-[11px] leading-4 text-gray-400 dark:text-gray-500">{result.note}</p>
                )}
                <Button onClick={closeWithdraw} className="mt-8 w-full max-w-xs py-2.5 text-sm">
                  {t("Done")}
                </Button>
              </div>
            ) : (
              /* ---------- Form ---------- */
              <>
                {errorMessage && (
                  <div role="alert" className="mb-3 flex items-start gap-2.5 rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-900/20 p-3.5">
                    <Icons.AlertTriangle size={15} className="mt-0.5 shrink-0 text-red-500" />
                    <div>
                      <p className="text-xs font-bold text-red-600 dark:text-red-400">{t("Could not confirm withdrawal")}</p>
                      <p className="mt-0.5 text-[11px] leading-4 text-red-500/90 dark:text-red-400/80">
                        {errorMessage} {t("Check your withdrawal history before trying again.")}
                      </p>
                    </div>
                  </div>
                )}

                {payoutStatus && <Card className="mb-3 p-4">{payoutStatus}</Card>}
                {balanceReady && hasPendingWithdraw && (
                  <p role="status" className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-200">
                    {t("A withdrawal is already pending. Check your statement for its status.")}
                  </p>
                )}

                {/* Payout destination on record */}
                <div className="relative overflow-hidden rounded-2xl border border-emerald-100 dark:border-emerald-900/40 bg-white dark:bg-gray-900 p-4 shadow-sm">
                  {accountLoading ? (
                    <div className="flex items-center gap-3 py-1">
                      <Spinner className="!py-0" />
                      <span className="text-xs text-gray-400 dark:text-gray-500">{t("Loading payout details…")}</span>
                    </div>
                  ) : !account ? (
                    <PayoutAccountNotice
                      failed={accountLoadFailed}
                      onRetry={loadPayoutAccount}
                      onAdd={() => navigate({ name: 'provider-profile' })}
                    />
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600">
                        {hasUpi ? <Icons.Smartphone size={18} /> : <Icons.Landmark size={18} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-gray-900 dark:text-gray-100">
                            {hasUpi ? 'UPI transfer' : 'Bank transfer (IMPS)'}
                          </p>
                          <button
                            onClick={() => navigate({ name: 'provider-profile' })}
                            className="shrink-0 text-[11px] font-semibold text-emerald-600 underline-offset-2 hover:underline"
                          >
                            {t("Change")}
                          </button>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                          {account.bank_upi_id
                            ? account.bank_upi_id
                            : account.bank_ifsc
                            ? `••••${(account.bank_account || '').slice(-4)} · IFSC ${account.bank_ifsc}`
                            : `••••${(account.bank_account || '').slice(-4)} · IFSC pending`}
                        </p>
                        {!hasDestination && (
                          <p className="mt-1 text-[11px] font-semibold text-red-500">
                            {t("Save a UPI ID or a bank account with IFSC on your profile first.")}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <WithdrawalAmount
                  amount={amount}
                  available={balanceReady ? available : null}
                  onAmountChange={setAmount}
                />

                {/* How it works now */}
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/60 dark:bg-emerald-900/20 p-3.5">
                  <Icons.Zap size={15} className="mt-0.5 shrink-0 text-emerald-600" />
                  <p className="text-[11px] leading-4 text-emerald-700 dark:text-emerald-300">
                    Transfers go out the moment you confirm — no admin approval to wait for.
                    UPI usually lands in minutes; bank payouts settle over IMPS the same day.
                  </p>
                </div>
              </>
            )}
          </div>

          {phase !== 'done' && account && (
            <div className="border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 pb-[max(1rem,var(--safe-area-bottom))]">
              <Button
                onClick={withdraw}
                disabled={!canSubmitWithdrawal}
                className="flex h-12 w-full items-center justify-center gap-2 py-3 text-sm"
              >
                {sending ? (
                  <Spinner className="!py-0" />
                ) : (
                  <>
                    <Icons.Zap size={15} /> {value > 0 ? t('Transfer {amount} now', { amount: inr(value) }) : t('Transfer now')}
                  </>
                )}
              </Button>
              <p className="mt-2 text-center text-[10px] text-gray-400 dark:text-gray-500">
                {t("By continuing you confirm the destination on your profile is yours.")}
              </p>
            </div>
          )}
      </dialog>

      {showStatement && (
        <div className="absolute inset-0 z-40 flex flex-col bg-gray-50 dark:bg-gray-950">
          <div className="flex items-center gap-3 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-3">
            <button onClick={() => setShowStatement(false)} className="text-gray-400 dark:text-gray-500"><Icons.X size={22} /></button>
            <p className="flex-1 text-base font-bold text-gray-900 dark:text-gray-100">{t("Statement")}</p>
          </div>
          <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar space-y-2 p-4">
            {cancellationError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
                {cancellationError}
              </p>
            )}
            {payoutStatus && <Card className="p-4">{payoutStatus}</Card>}
            {balanceReady && payouts.length > 0 && (
              <>
                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{t("Withdrawals")}</h3>
                {payouts.map((p) => (
                  <Card key={p.id} className="p-3">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-full ${p.status === 'completed' ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600' : p.status === 'failed' ? 'bg-red-50 dark:bg-red-900/30 text-red-500' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-600'}`}>
                        <Icons.ArrowDownToLine size={16} />
                      </div>
                      <div className="flex-1">
                        <p className={`text-sm font-semibold capitalize text-gray-900 dark:text-gray-100`}>
                          {p.status}{p.transfer_mode ? ` · ${p.transfer_mode}` : ''}
                        </p>
                        <p className="text-[11px] text-gray-400 dark:text-gray-500">{formatDate(p.created_at, language)}</p>
                      </div>
                      <span className="text-sm font-bold text-gray-900 dark:text-gray-100">-{inr(p.amount)}</span>
                    </div>
                    {p.status === 'completed' && p.settlement_ref && (
                      <p className="mt-2 min-w-0 break-all rounded-lg bg-gray-50 dark:bg-gray-800 px-2.5 py-1.5 text-[10px] text-gray-400 dark:text-gray-500">
                     <span className="font-semibold text-gray-500 dark:text-gray-400">Ref · </span>
                        {p.settlement_ref}
                      </p>
                    )}
                    {p.status === 'failed' && p.note && (
                      <p className="mt-2 text-[10px] text-red-400 dark:text-red-500/80">{p.note}</p>
                    )}
                    {p.status === 'requested' && (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <p className="text-[10px] text-gray-400 dark:text-gray-500">{t("Waiting to transfer — you can still cancel.")}</p>
                        <button
                          type="button"
                          disabled={cancellingId !== null || payoutsLoading}
                          onClick={() => cancelWithdrawal(p.id)}
                          className="min-h-11 shrink-0 rounded-full border border-red-200 px-3 text-xs font-bold text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 disabled:opacity-50 dark:border-red-900/40 dark:text-red-300"
                        >
                          {cancellingId === p.id ? 'Cancelling…' : t("Cancel")}
                        </button>
                      </div>
                    )}
                  </Card>
                ))}
                <div className="h-px bg-gray-200 dark:bg-gray-700" />
              </>
            )}
            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{t("Earnings")}</h3>
            {loading ? (
              <Spinner className="py-8" />
            ) : loadFailed ? (
              <EarningsHistoryError onRetry={reloadHistory} />
            ) : completed.length === 0 ? (
              <EmptyState icon={<Icons.Wallet size={26} />} title={t("No earnings yet")} subtitle="Complete jobs to start earning." />
            ) : (
              completed.map((b: Booking) => (
                <Card key={b.id} className="flex items-center gap-3 p-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600">
                    <Icons.Wallet size={16} />
                  </div>
                  <div className="flex-1">
                    <p className="truncate text-sm font-semibold text-gray-900 dark:text-gray-100">{b.service_name}</p>
                    <p className="text-[11px] text-gray-400 dark:text-gray-500">{formatDate(b.scheduled_date, language)} · {b.customer_name}</p>
                  </div>
                  <span className="text-sm font-bold text-emerald-600">+{inr(b.provider_earnings ?? b.total_amount)}</span>
                </Card>
              ))
            )}
            <div className="mt-1 flex items-center justify-between rounded-xl bg-white dark:bg-gray-900 p-4 shadow-sm">
              <span className="text-sm font-bold text-gray-900 dark:text-gray-100">{t("Total earned")}</span>
              <span className="text-base font-bold text-emerald-600">{historyReady ? inr(totalEarnings) : '—'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
