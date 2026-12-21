import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useTranslation } from '@/i18n/language';
import { PrivacyNotice } from '@/components/PrivacyNotice';
import { useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, Clock3,
  IndianRupee, Mail, MapPin, Menu, Phone, ShieldCheck, X,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useApp } from '@/context/app-context';
import { CUSTOMER_SITE_URL } from '@/config/site-links';
import { serviceImage } from '@/utils/service-images';

const SUPPORT_PHONE = '1800-200-9876';
const SUPPORT_EMAIL = 'partners@luckyseva.com';
const formatINR = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;

const trades = [
  { slug: 'electrician', label: 'Electrician' },
  { slug: 'plumber', label: 'Plumber' },
  { slug: 'ac-repair', label: 'AC technician' },
  { slug: 'cleaning', label: 'Home cleaning' },
  { slug: 'carpenter', label: 'Carpenter' },
  { slug: 'painting', label: 'Painter' },
  { slug: 'appliance-repair', label: 'Appliance repair' },
  { slug: 'beauty-salon', label: 'Salon professional' },
  { slug: 'pest-control', label: 'Pest control' },
  { slug: 'physiotherapy', label: 'Physiotherapy' },
  { slug: 'packer-mover', label: 'Packers & movers' },
  { slug: 'cctv-security', label: 'CCTV & security' },
  { slug: 'laundry-dry-cleaning', label: 'Laundry' },
  { slug: 'lawn-garden', label: 'Gardening' },
  { slug: 'other', label: 'Other — tell us your trade' },
];

const benefits = [
  { icon: MapPin, title: 'Relevant local requests', body: 'See service requests that match your trade and service area.' },
  { icon: IndianRupee, title: 'Clear job details', body: 'Review the job value and applicable platform fee before accepting.' },
  { icon: Banknote, title: 'Track your payouts', body: 'Keep your earnings and payout information together in one place.' },
  { icon: Clock3, title: 'Work on your schedule', body: 'Choose when you are available and which requests to accept.' },
];

const steps = [
  { number: '01', title: 'Create your account', body: 'Verify your mobile number and share your basic details.' },
  { number: '02', title: 'Complete verification', body: 'Add your trade, service area and the requested documents.' },
  { number: '03', title: 'Receive requests', body: 'Review matching customer requests and choose the jobs you want.' },
  { number: '04', title: 'Manage your work', body: 'Track bookings, update job status and follow your payouts.' },
];

const faqs = [
  { q: 'Is there a joining fee?', a: 'You can start the partner application without a joining fee. Any applicable platform fee is shown with the job details before you accept a request.' },
  { q: 'How do I register as a professional?', a: 'Start your partner application, enter your details and trade, then verify your number with OTP.' },
  { q: 'Can I choose which requests to accept?', a: 'Yes. Review the request details and accept only the work that suits your trade, service area and availability.' },
  { q: 'What information do I need to register?', a: 'You will be asked for your name, mobile number, profession and service area. Email and experience details can also be provided. Any additional verification requirements will be shown in the application.' },
];

const scrollTo = (id: string) =>
  document.getElementById(id)?.scrollIntoView({
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });

function EarningsCalculator() {
  const { t } = useTranslation();
  const [jobsPerWeek, setJobsPerWeek] = useState(15);
  const [averageJobValue, setAverageJobValue] = useState(800);
  const gross = jobsPerWeek * averageJobValue * 4.33;
  const fee = gross * 0.15;
  const estimatedEarnings = gross - fee;
  return (
    <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm sm:p-8">
      <div className="flex items-center justify-between gap-4"><label htmlFor="jobs-per-week" className="text-sm font-semibold text-slate-700">{t("Jobs per week")}</label><output htmlFor="jobs-per-week" className="text-2xl font-extrabold text-slate-950">{jobsPerWeek}</output></div>
      <input id="jobs-per-week" type="range" min="1" max="35" value={jobsPerWeek} onChange={(event) => setJobsPerWeek(Number(event.target.value))} className="mt-5 w-full accent-[#006747]" />
      <div className="mt-6"><p className="text-sm font-semibold text-slate-700">{t("Average job value")}</p><div className="mt-3 grid grid-cols-3 gap-2">
        {[500, 800, 1200].map((value) => <button key={value} type="button" onClick={() => setAverageJobValue(value)} aria-pressed={averageJobValue === value} className={`min-h-11 rounded-2xl border px-1 py-3 text-sm sm:px-3 font-bold transition ${averageJobValue === value ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200'}`}>{formatINR(value)}</button>)}
      </div></div>
      <div className="mt-7 rounded-2xl bg-slate-950 p-5 text-white"><p className="text-xs font-semibold uppercase tracking-wider text-slate-300">{t("Example monthly earnings")}</p><p className="mt-2 text-3xl font-extrabold">{formatINR(estimatedEarnings)}</p><div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/15 pt-3 text-xs text-slate-300"><span>{t("Gross:")} {formatINR(gross)}</span><span>{t("Assumed 15% fee:")} {formatINR(fee)}</span></div></div>
    </div>
  );
}
function PartnerLoginCard() {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const [phone, setPhone] = useState('');
  const [touched, setTouched] = useState(false);
  const valid = /^[6-9]\d{9}$/.test(phone);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (valid) navigate({ name: 'provider-auth', phone, signup: true });
  };

  return (
    <div className="flex h-full min-w-0 flex-col justify-center rounded-3xl border border-[#dce6df] bg-white p-5 shadow-[0_20px_50px_-44px_rgba(16,42,36,0.45)] sm:p-7 lg:p-8">
      <span className="mb-5 flex size-11 items-center justify-center rounded-xl bg-[#edf6f0] text-emerald-800">
        <ShieldCheck size={21} aria-hidden="true" />
      </span>
      <h2 className="font-partner-display wrap-anywhere text-2xl sm:text-[1.65rem] font-bold leading-tight tracking-tight text-[#142820]">{t("Start your application")}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">{t("Enter your mobile number to begin. You’ll add your trade and service area before OTP verification.")}</p>
      <form onSubmit={submit} className="mt-5">
        <label htmlFor="partner-phone" className="text-sm font-semibold text-slate-800">{t("Mobile number")}</label>
        <div className={`mt-2 flex h-[52px] items-center rounded-xl border bg-white px-4 focus-within:ring-4 focus-within:ring-emerald-100 ${touched && !valid ? 'border-red-400' : 'border-slate-200 focus-within:border-emerald-400'}`}>
          <span className="border-r border-slate-200 pr-3 text-sm font-semibold text-slate-800">+91</span>
          <input
            id="partner-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={phone}
            onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
            onBlur={() => setTouched(true)}
            placeholder={t("Enter mobile number")}
            aria-invalid={touched && !valid}
            aria-describedby={touched && !valid ? 'partner-phone-error' : undefined}
            className="h-full min-w-0 flex-1 scroll-mt-28 bg-transparent pl-3 text-base text-slate-900 outline-none placeholder:text-slate-500"
          />
        </div>
        {touched && !valid && <p id="partner-phone-error" className="mt-2 text-xs text-red-700">{t("Enter a valid 10-digit mobile number.")}</p>}
        <button type="submit" disabled={!valid} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 disabled:shadow-none">
          {t("Continue application")} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </form>
      <div className="mt-3 text-xs leading-5 text-slate-600">{t("How we use your information")}{' '}<PrivacyNotice role="partner" /></div>
      <p className="mt-5 flex flex-wrap items-center justify-between gap-x-3 border-t border-slate-100 text-xs leading-5 text-slate-600">
        {t("Already a partner?")}{' '}
        <button type="button" onClick={() => navigate({ name: 'provider-auth' })} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline underline-offset-4">{t("Sign in")}</button>
      </p>
    </div>
  );
}

export const ProviderLandingScreen = () => {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const goToLogin = () => navigate({ name: 'provider-auth' });
  const startApplication = () => {
    setMenuOpen(false);
    document.getElementById('partner-phone')?.focus();
  };
  const navItems = [
    { label: 'Benefits', id: 'benefits' },
    { label: 'How it works', id: 'how-it-works' },
    { label: 'Trades', id: 'trades' },
    { label: 'Earnings', id: 'earnings' },
    { label: 'FAQs', id: 'faqs' },
  ];

  return (
    <main data-theme="light" className="scheme-light min-h-0 flex-1 overflow-y-auto bg-white font-[Plus_Jakarta_Sans,ui-sans-serif,system-ui] text-slate-900">
      <header className="sticky top-0 z-50 border-b border-[#e1e9e4] bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1600px] items-center gap-2 px-3 sm:gap-5 sm:px-8 lg:px-6">
          <button type="button" onClick={() => scrollTo('top')} className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
            <Logo size={37} className="rounded-xl" />
            <span className="text-left">
              <span className="block text-lg font-extrabold leading-none tracking-tight">Lucky<span className="text-orange-700">Seva</span></span>
              <span className="mt-1 block text-[10px] font-semibold tracking-wide text-slate-500">{t("For professionals")}</span>
            </span>
          </button>
          <nav aria-label={t("Partner navigation")} className="mx-auto hidden items-center gap-4 lg:flex xl:gap-7">
            {navItems.map((item) => <button key={item.id} type="button" onClick={() => scrollTo(item.id)} className="whitespace-nowrap rounded-md text-sm font-medium text-slate-600 transition hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">{t(item.label)}</button>)}
          </nav>
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <button type="button" onClick={goToLogin} className="rounded-full px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">{t("Partner login")}</button>
            <button type="button" onClick={startApplication} className="inline-flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700">{t("Become a partner")} <ArrowUpRight size={15} /></button>
          </div>
          <LanguageSwitch className="ml-auto text-slate-700 lg:ml-0" />
          <button type="button" onClick={goToLogin} aria-label={t("Partner login")} className="hidden sm:inline-flex min-h-11 shrink-0 items-center rounded-full border border-slate-200 px-3 text-xs sm:text-sm font-bold text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 lg:hidden">
            {t("Sign in")}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 lg:hidden"
            aria-label={menuOpen ? t("Close menu") : t("Open menu")}
            aria-expanded={menuOpen}
            aria-controls="partner-mobile-nav"
          >
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>
        <nav id="partner-mobile-nav" aria-label={t("Partner navigation")} hidden={!menuOpen} className="max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-slate-100 bg-white px-4 py-4 lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {navItems.map((item) => <button key={item.id} type="button" onClick={() => { scrollTo(item.id); setMenuOpen(false); }} className="rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-emerald-50">{t(item.label)}</button>)}
            <button type="button" onClick={goToLogin} className="rounded-lg px-3 py-3 text-left text-sm font-semibold text-emerald-800 sm:hidden">{t("Partner login")}</button>
            <button type="button" onClick={startApplication} className="mt-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800">{t("Become a partner")}</button>
          </div>
        </nav>
      </header>

      <div id="top" className="scroll-mt-[72px]" />
      <section className="bg-[#f2f6f2]">
        <div className="mx-auto grid min-w-0 max-w-[1600px] grid-cols-1 gap-4 px-4 py-5 sm:px-8 lg:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,23.5rem)] lg:gap-5 lg:py-10 xl:grid-cols-[minmax(0,1fr)_25rem]">
          <div className="relative isolate flex min-w-0 items-end overflow-hidden rounded-3xl bg-[#102a24] px-5 py-9 sm:px-9 sm:py-11 lg:min-h-[29rem] lg:px-10">
            <img
              src={serviceImage('electrician')}
              alt=""
              width={720}
              height={481}
              className="absolute inset-y-0 right-0 -z-20 h-full w-[83%] object-cover object-[58%_center]"
            />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#102a24_3%,rgba(16,42,36,.95)_23%,rgba(16,42,36,.62)_65%,rgba(16,42,36,.18)_100%)]" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-[#102a24] via-[#102a24]/50 to-transparent" />
            <div>
              <p className="text-sm font-semibold text-emerald-200">{t("LuckySeva for professionals")}</p>
              <h1 className="font-partner-display mt-3 max-w-[12ch] text-[clamp(2rem,6vw,4.25rem)] font-bold leading-[1.04] tracking-[-0.045em] text-white">
                {t("Grow your local service business.")}
              </h1>
              <p className="mt-4 max-w-[36ch] text-sm leading-6 text-emerald-50 sm:text-base sm:leading-7">
                {t("Get discovered by nearby customers, choose the jobs that suit you, and track your work in one place.")}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="button" onClick={startApplication} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#d2f2b0] px-4 text-sm font-bold text-[#153528] transition hover:bg-[#e1f7cf] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200 sm:px-5">
                  {t("Become a partner")} <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => scrollTo('how-it-works')} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-200">
                  {t("How it works")} <ChevronDown size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
          <PartnerLoginCard />
        </div>
      </section>

      <section id="benefits" className="scroll-mt-24 bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-6">
          <h2 className="font-partner-display max-w-xl text-3xl font-bold tracking-tight text-[#142820] sm:text-4xl">{t("Run your business on your terms.")}</h2>
          <div className="mt-7 grid overflow-hidden rounded-[1.5rem] border border-[#e0e9e3] bg-[#e0e9e3] sm:grid-cols-2 sm:gap-px lg:grid-cols-4">
            {benefits.map((item) => (
              <article key={item.title} className="border-b border-[#e0e9e3] bg-[#f7faf7] p-5 last:border-b-0 sm:border-0 lg:p-6">
                <span className="flex size-10 items-center justify-center rounded-xl bg-[#e8f3eb] text-emerald-800">
                  <item.icon size={19} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-bold text-[#142820]">{t(item.title)}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{t(item.body)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-[#f2f6f2] py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1600px] gap-7 px-4 sm:px-8 lg:px-6 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)] lg:items-start lg:gap-14">
          <div className="max-w-sm">
            <h2 className="font-partner-display text-3xl font-bold tracking-tight text-[#142820] sm:text-4xl">{t("From application to your first job.")}</h2>
            <button type="button" onClick={startApplication} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700">
              {t("Start your application")} <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2">
            {steps.map((step) => (
              <li key={step.number} className="rounded-2xl border border-[#e0e9e3] bg-white p-5">
                <span className="text-xs font-bold tabular-nums text-emerald-800" aria-hidden="true">{step.number}</span>
                <h3 className="mt-2 text-base font-bold text-[#142820]">{t(step.title)}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">{t(step.body)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="earnings" className="scroll-mt-24 bg-white py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 sm:px-8 lg:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-center">
          <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">{t("Earnings estimator")}</p><h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{t("Plan with a simple estimate.")}</h2><p className="mt-4 text-sm leading-7 text-slate-600">{t("Adjust the number of jobs and average job value to see an illustrative monthly estimate after the platform fee.")}</p><p className="mt-4 text-xs leading-5 text-slate-500">{t("Actual fees and earnings vary by job, trade and location.")}</p></div>
          <EarningsCalculator />
        </div>
      </section>
      <section id="trades" className="scroll-mt-24 bg-[#f2f6f2] py-12 sm:py-16">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">{t("Our service network")}</p><h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{t("Your skill has a place here.")}</h2></div>
            <p className="max-w-md text-sm leading-6 text-slate-600">{t("Explore the professional categories supported by LuckySeva.")}</p>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4 xl:grid-cols-5">
            {trades.map((trade) => (
              <button
                key={trade.slug}
                type="button"
                onClick={startApplication}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#e0e9e3] bg-white text-left transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <img
                  src={serviceImage(trade.slug)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="aspect-[5/3] w-full bg-slate-100 object-cover"
                />
                <span className="flex min-h-14 w-full flex-1 items-center justify-between gap-2 px-3 py-3 text-sm font-semibold text-slate-800 sm:px-4">
                  {t(trade.label)}
                  <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-emerald-700" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="requirements" className="scroll-mt-24 bg-white py-16">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-6"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">{t("Before you apply")}</p><h2 className="mt-3 text-2xl font-extrabold text-slate-950 sm:text-3xl">{t("Keep these details ready.")}</h2><p className="mt-3 text-sm leading-6 text-slate-600">{t("The current registration form asks for the following details. Additional verification, if needed, will be requested in the app.")}</p></div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{["Your name and active mobile number","Your profession or trade","Your service area or locality","Years of experience (if available)","Email address (optional)"].map((item) => <div key={item} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-700"><Check size={17} className="mt-0.5 shrink-0 text-emerald-600" />{t(item)}</div>)}</div>
        </div>
      </section>
      <section id="faqs" className="scroll-mt-24 bg-white py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1600px] gap-8 px-4 sm:px-8 lg:px-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">{t("Need to know")}</p><h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{t("Questions, answered.")}</h2><p className="mt-4 max-w-sm text-sm leading-7 text-slate-600">{t("A few things professionals often ask before joining the network.")}</p><div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-5"><p className="text-sm font-bold text-slate-900">{t("Need help with your application?")}</p><a href={`tel:${SUPPORT_PHONE.replace(/\D/g, '')}`} className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"><Phone size={15} />{SUPPORT_PHONE}</a><a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><Mail size={15} />{SUPPORT_EMAIL}</a></div></div>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map((faq, index) => <details key={faq.q} className="group py-5" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900 [&::-webkit-details-marker]:hidden">{t(faq.q)}<ChevronDown size={17} className="shrink-0 text-slate-400 transition group-open:rotate-180" /></summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-slate-600">{t(faq.a)}</p>
            </details>)}
          </div>
        </div>
      </section>

      <section className="bg-[#102a24] py-12 text-white sm:py-16">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 sm:px-8 lg:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">{t("Join the partner network")}</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{t("Ready to grow with LuckySeva?")}</h2><p className="mt-4 text-sm leading-7 text-slate-300">{t("Create your partner account and take the first step towards managing more local service opportunities.")}</p></div>
          <button type="button" onClick={startApplication} className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-700 px-7 text-sm font-bold text-white transition hover:bg-emerald-800">{t("Become a partner")} <ArrowRight size={17} /></button>
        </div>
      </section>

      <footer className="border-t border-[#315047] bg-[#132d26]">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 py-10 sm:px-8 lg:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3"><Logo size={38} className="rounded-xl" /><div><p className="font-extrabold text-slate-100">Lucky<span className="text-orange-300">Seva</span></p><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300">{t("For professionals")}</p></div></div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">{navItems.map((item) => <button key={item.id} type="button" onClick={() => scrollTo(item.id)} className="transition hover:text-emerald-200">{t(item.label)}</button>)}<a href={`tel:${SUPPORT_PHONE.replace(/\D/g, '')}`} className="transition hover:text-emerald-200">{t("Partner support")}</a><a href={CUSTOMER_SITE_URL} className="inline-flex items-center gap-1 transition hover:text-emerald-200">{t("Customer website")} <ArrowUpRight size={13} /></a></div>
          <button type="button" onClick={goToLogin} className="text-sm font-bold text-emerald-300 hover:text-emerald-200">{t("Partner login")} <ArrowRight size={14} className="ml-1 inline" /></button>
        </div>
        <div className="border-t border-[#315047] py-4 text-center text-xs text-slate-300">© {new Date().getFullYear()} LuckySeva. All rights reserved.</div>
      </footer>
    </main>
  );
};
