import { PrivacyNotice } from '@/components/PrivacyNotice';
import { useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, Clock3,
  IndianRupee, Mail, MapPin, Menu, Phone, ShieldCheck, Smartphone, X,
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

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

function EarningsCalculator() {
  const [jobsPerWeek, setJobsPerWeek] = useState(15);
  const [averageJobValue, setAverageJobValue] = useState(800);
  const gross = jobsPerWeek * averageJobValue * 4.33;
  const fee = gross * 0.15;
  const estimatedEarnings = gross - fee;
  return (
    <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 shadow-sm sm:p-8">
      <div className="flex items-center justify-between gap-4"><label htmlFor="jobs-per-week" className="text-sm font-semibold text-slate-700">Jobs per week</label><output htmlFor="jobs-per-week" className="text-2xl font-extrabold text-slate-950">{jobsPerWeek}</output></div>
      <input id="jobs-per-week" type="range" min="1" max="35" value={jobsPerWeek} onChange={(event) => setJobsPerWeek(Number(event.target.value))} className="mt-5 w-full accent-emerald-500" />
      <div className="mt-6"><p className="text-sm font-semibold text-slate-700">Average job value</p><div className="mt-3 grid grid-cols-3 gap-2">
        {[500, 800, 1200].map((value) => <button key={value} type="button" onClick={() => setAverageJobValue(value)} aria-pressed={averageJobValue === value} className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${averageJobValue === value ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200'}`}>{formatINR(value)}</button>)}
      </div></div>
      <div className="mt-7 rounded-2xl bg-slate-950 p-5 text-white"><p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Example monthly earnings</p><p className="mt-2 text-3xl font-extrabold">{formatINR(estimatedEarnings)}</p><div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/15 pt-3 text-xs text-slate-300"><span>Gross: {formatINR(gross)}</span><span>Assumed 15% fee: {formatINR(fee)}</span></div></div>
    </div>
  );
}
function PartnerLoginCard() {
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
    <div className="relative rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(15,23,42,0.32)] sm:p-7">
      <div className="mb-6 flex items-center gap-3">
        <Logo size={42} className="rounded-xl ring-1 ring-slate-200" />
        <div>
          <p className="text-lg font-extrabold tracking-tight text-slate-900">Lucky<span className="text-orange-700">Seva</span></p>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Partner account</p>
        </div>
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-slate-900">Start your partner application</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">Enter your mobile number to start. You’ll add your trade and service area before verifying with OTP.</p>
      <form onSubmit={submit} className="mt-6">
        <label htmlFor="partner-phone" className="text-sm font-semibold text-slate-800">Mobile number</label>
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
            placeholder="Enter mobile number"
            aria-invalid={touched && !valid}
            aria-describedby={touched && !valid ? 'partner-phone-error' : undefined}
            className="h-full min-w-0 flex-1 scroll-mt-28 bg-transparent pl-3 text-base text-slate-900 outline-none placeholder:text-slate-500"
          />
        </div>
        {touched && !valid && <p id="partner-phone-error" className="mt-2 text-xs text-red-700">Enter a valid 10-digit mobile number.</p>}
        <button type="submit" disabled={!valid} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 disabled:shadow-none">
          Continue application <ArrowRight size={16} aria-hidden="true" />
        </button>
      </form>
      <div className="mt-4 text-center text-xs leading-5 text-slate-500">How we use your information{' '}<PrivacyNotice role="partner" /></div>
      <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
        <ShieldCheck size={14} className="text-emerald-600" /> Your sign-in is protected with OTP
      </div>
      <p className="mt-5 border-t border-slate-100 pt-4 text-center text-xs leading-5 text-slate-500">
        Already a partner?{' '}
        <button type="button" onClick={() => navigate({ name: 'provider-auth' })} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline underline-offset-4">Sign in</button>
      </p>
    </div>
  );
}

export const ProviderLandingScreen = () => {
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
    <main data-theme="light" className="scheme-light no-scrollbar min-h-0 flex-1 overflow-y-auto scroll-smooth bg-white font-[Plus_Jakarta_Sans,ui-sans-serif,system-ui] text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center gap-6 px-5 sm:px-8">
          <button type="button" onClick={() => scrollTo('top')} className="flex shrink-0 items-center gap-3">
            <Logo size={42} className="rounded-xl" />
            <span className="text-left">
              <span className="block text-xl font-extrabold leading-none tracking-tight">Lucky<span className="text-orange-700">Seva</span></span>
              <span className="mt-1 block text-[9px] font-bold uppercase tracking-[0.24em] text-slate-500">For professionals</span>
            </span>
          </button>
          <nav className="ml-auto hidden items-center gap-8 xl:flex">
            {navItems.map((item) => <button key={item.id} type="button" onClick={() => scrollTo(item.id)} className="text-sm font-medium text-slate-600 transition hover:text-emerald-700">{item.label}</button>)}
          </nav>
          <div className="ml-auto hidden items-center gap-3 xl:flex">
            <button type="button" onClick={goToLogin} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700">Partner login</button>
            <button type="button" onClick={startApplication} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800">Become a partner <ArrowUpRight size={15} /></button>
          </div>
          <button type="button" onClick={goToLogin} className="ml-auto inline-flex min-h-11 shrink-0 items-center rounded-full border border-slate-200 px-3 text-sm font-bold text-emerald-800 xl:hidden">
            Partner login
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 xl:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="partner-mobile-nav"
          >
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>
        <nav id="partner-mobile-nav" aria-label="Partner navigation" hidden={!menuOpen} className="max-h-[calc(100dvh-76px)] overflow-y-auto border-t border-slate-100 bg-white px-5 py-4 xl:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {navItems.map((item) => <button key={item.id} type="button" onClick={() => { scrollTo(item.id); setMenuOpen(false); }} className="rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-emerald-50">{item.label}</button>)}
            <button type="button" onClick={startApplication} className="mt-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800">Become a partner</button>
          </div>
        </nav>
      </header>

      <div id="top" className="scroll-mt-[76px]" />
      <section className="relative isolate overflow-hidden bg-slate-900">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 84% 12%, rgba(194,65,12,0.22), transparent 55%), radial-gradient(ellipse at 8% 12%, rgba(5,150,105,0.16), transparent 50%)',
          }}
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] lg:gap-14 lg:py-20">
          <div className="min-w-0">
            <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              <span aria-hidden="true" className="h-px w-8 shrink-0 bg-emerald-400" />
              LuckySeva Partner Programme
            </p>
            <h1 className="font-partner-display mt-6 max-w-xl text-[clamp(2.5rem,8vw,4.5rem)] font-bold leading-[1.04] tracking-[-0.045em] text-white">
              Grow your business with <span className="text-emerald-300">LuckySeva.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-300 sm:text-lg">
              Get discovered by customers nearby, choose the jobs that suit you and manage your work in one place.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={startApplication} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-emerald-700 px-7 text-sm font-bold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300">
                Become a partner <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => scrollTo('how-it-works')} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-slate-500 px-7 text-sm font-bold text-slate-100 transition hover:border-slate-300 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-300">
                <Smartphone size={16} aria-hidden="true" /> How it works
              </button>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md">
            <PartnerLoginCard />
          </div>
        </div>
      </section>

      <section id="benefits" className="scroll-mt-24 bg-slate-50/70 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Why partner with LuckySeva</p>
            <h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Built for professionals.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">The tools and support to help you manage your service business with confidence.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map((item) => <article key={item.title} className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/50">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><item.icon size={22} /></span>
              <h3 className="mt-5 text-base font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{item.body}</p>
            </article>)}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Getting started</p>
            <h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Four simple steps to get started.</h2>
            <p className="mt-4 text-base leading-7 text-slate-600">A clear process from your first sign-in to managing customer requests.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => <article key={step.number} className="rounded-2xl border border-slate-200 bg-white p-6">
              <span className="text-sm font-extrabold tracking-widest text-emerald-700">{step.number}</span>
              <h3 className="mt-5 text-lg font-bold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{step.body}</p>
            </article>)}
          </div>
        </div>
      </section>

      <section id="earnings" className="scroll-mt-24 bg-white py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Earnings estimator</p><h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Plan with a simple estimate.</h2><p className="mt-4 text-sm leading-7 text-slate-600">Adjust the number of jobs and average job value to see an illustrative monthly estimate after the platform fee.</p><p className="mt-4 text-xs leading-5 text-slate-500">Actual fees and earnings vary by job, trade and location.</p></div>
          <EarningsCalculator />
        </div>
      </section>
      <section id="trades" className="scroll-mt-24 bg-slate-50/70 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Our service network</p><h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Your skill has a place here.</h2></div>
            <p className="max-w-md text-sm leading-6 text-slate-600">Explore the professional categories supported by LuckySeva.</p>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {trades.map((trade) => (
              <button
                key={trade.slug}
                type="button"
                onClick={startApplication}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <img
                  src={serviceImage(trade.slug)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/9] w-full bg-slate-100 object-cover"
                />
                <span className="flex min-h-14 w-full flex-1 items-center justify-between gap-2 px-3 py-3 text-sm font-semibold text-slate-800 sm:px-4">
                  {trade.label}
                  <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-emerald-700" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="requirements" className="scroll-mt-24 bg-white py-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Before you apply</p><h2 className="mt-3 text-2xl font-extrabold text-slate-950 sm:text-3xl">Keep these details ready.</h2><p className="mt-3 text-sm leading-6 text-slate-600">The current registration form asks for the following details. Additional verification, if needed, will be requested in the app.</p></div>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{["Your name and active mobile number","Your profession or trade","Your service area or locality","Years of experience (if available)","Email address (optional)"].map((item) => <div key={item} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-700"><Check size={17} className="mt-0.5 shrink-0 text-emerald-600" />{item}</div>)}</div>
        </div>
      </section>
      <section id="faqs" className="scroll-mt-24 bg-white py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-700">Need to know</p><h2 className="font-partner-display mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Questions, answered.</h2><p className="mt-4 max-w-sm text-sm leading-7 text-slate-600">A few things professionals often ask before joining the network.</p><div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-5"><p className="text-sm font-bold text-slate-900">Need help with your application?</p><a href={`tel:${SUPPORT_PHONE.replace(/\D/g, '')}`} className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"><Phone size={15} />{SUPPORT_PHONE}</a><a href={`mailto:${SUPPORT_EMAIL}`} className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-700"><Mail size={15} />{SUPPORT_EMAIL}</a></div></div>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map((faq, index) => <details key={faq.q} className="group py-5" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900 [&::-webkit-details-marker]:hidden">{faq.q}<ChevronDown size={17} className="shrink-0 text-slate-400 transition group-open:rotate-180" /></summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-slate-600">{faq.a}</p>
            </details>)}
          </div>
        </div>
      </section>

      <section className="bg-slate-950 py-16 text-white sm:py-20">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">Join the partner network</p><h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Ready to grow with LuckySeva?</h2><p className="mt-4 text-sm leading-7 text-slate-300">Create your partner account and take the first step towards managing more local service opportunities.</p></div>
          <button type="button" onClick={startApplication} className="inline-flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-700 px-7 text-sm font-bold text-white transition hover:bg-emerald-800">Become a partner <ArrowRight size={17} /></button>
        </div>
      </section>

      <footer className="border-t border-slate-700 bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-10 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3"><Logo size={38} className="rounded-xl" /><div><p className="font-extrabold text-slate-100">Lucky<span className="text-orange-300">Seva</span></p><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300">For professionals</p></div></div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">{navItems.map((item) => <button key={item.id} type="button" onClick={() => scrollTo(item.id)} className="transition hover:text-emerald-200">{item.label}</button>)}<a href={`tel:${SUPPORT_PHONE.replace(/\D/g, '')}`} className="transition hover:text-emerald-200">Partner support</a><a href={CUSTOMER_SITE_URL} className="inline-flex items-center gap-1 transition hover:text-emerald-200">Customer website <ArrowUpRight size={13} /></a></div>
          <button type="button" onClick={goToLogin} className="text-sm font-bold text-emerald-300 hover:text-emerald-200">Partner login <ArrowRight size={14} className="ml-1 inline" /></button>
        </div>
        <div className="border-t border-slate-700 py-4 text-center text-xs text-slate-300">© {new Date().getFullYear()} LuckySeva. All rights reserved.</div>
      </footer>
    </main>
  );
};
