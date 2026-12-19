import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useTranslation } from '@/i18n/language';
import { PrivacyNotice } from '@/components/PrivacyNotice';
import { useEffect, useRef, useState } from 'react';
import {
  Phone,
  ArrowRight,
  ArrowLeft,
  User,
  Mail,
  MapPin,
  LocateFixed,
  Pencil,
  Wrench,
  Briefcase,
} from 'lucide-react';
import { Logo, Wordmark } from '@/components/Logo';
import { NativeLoginFooter, NativeLoginHeader, nativeLoginPanel } from '@/components/NativeLoginBranding';
import { DevOtpHint } from '@/components/DevOtpHint';
import { useApp } from '@/context/app-context';
import { CUSTOMER_SITE_URL } from '@/config/site-links';
import { api, isSignupRequired, otpErrorMessage, setApiToken } from '@/services/api';
import { registerPush } from '@/services/push';
import { fetchCurrentLocation, areaFrom } from '@/services/location';
import { isNative } from '@/utils/native';
import partnerPhoto from '@/assets/services/ac-repair.jpg';

// Auth accent, kept on the same emerald ramp the rest of the app uses
// (Tailwind emerald-500/600) so signing in does not read as a different product.
const GREEN = '#10B981'; // emerald-500
const GREEN_SOFT = 'rgba(16, 185, 129, 0.10)';
const textButton = 'min-h-11 rounded-sm font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60 dark:text-emerald-300';
const phoneRegex = /^[6-9]\d{9}$/;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Shown only if a backend answers with the signup_required code but no message.
const UNREGISTERED_FALLBACK = 'This number is not registered yet. Please sign up first.';

function categoryFor(profession: string): string {
  const p = profession.toLowerCase();
  if (/plumb|tap|leak|pipe|drain/.test(p)) return 'plumber';
  if (/electr|wire|inverter|switch/.test(p)) return 'electrician';
  if (/ac|air\s?cond/.test(p)) return 'ac-repair';
  if (/clean|housekeeping/.test(p)) return 'cleaning';
  if (/carpent|wood|furniture/.test(p)) return 'carpenter';
  if (/paint|texture/.test(p)) return 'painting';
  if (/appliance|wash|fridge|microwave|geyser/.test(p)) return 'appliance-repair';
  if (/beauty|salon|hair|makeup|spa|facial/.test(p)) return 'beauty-salon';
  if (/pest|termite|roach/.test(p)) return 'pest-control';
  if (/physio|physiotherap|rehab|exercise|massage/.test(p)) return 'physiotherapy';
  if (/packer|mover|shifting|relocation/.test(p)) return 'packer-mover';
  if (/cctv|camera|security|surveillance|alarm/.test(p)) return 'cctv-security';
  if (/laundry|dry\s?clean|launder|ironing/.test(p)) return 'laundry-dry-cleaning';
  if (/lawn|garden|landscap|terrace\s?garden|hedge/.test(p)) return 'lawn-garden';
  return 'other';
}

export const ProviderAuthScreen = ({ initialPhone, initialSignup = false }: { initialPhone?: string; initialSignup?: boolean } = {}) => {
  const { t } = useTranslation();
  const { setProviderId, navigate } = useApp();
  const [step, setStep] = useState<'phone' | 'signup' | 'otp' | 'signup-otp'>(initialSignup ? 'signup' : 'phone');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [professionTouched, setProfessionTouched] = useState(false);
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [timer, setTimer] = useState(30);
  const [form, setForm] = useState({
    name: '',
    phone: initialPhone ?? '',
    email: '',
    profession: '',
    experience: '',
    serviceArea: '',
    latitude: null as number | null,
    longitude: null as number | null,
  });
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const noticeTimer = useRef<number | null>(null);

  const validPhone = phoneRegex.test(form.phone);
  const validEmail = emailRegex.test(form.email.trim());
  // Only complain after the user leaves the field / tries to move on, never while
  // they are still typing the remaining digits of a 10-digit number.
  const badPhone = phoneTouched && form.phone.length > 0 && !validPhone;
  const code = digits.join('');

  useEffect(() => {
    if (step === 'otp' || step === 'signup-otp') inputs.current[0]?.focus();
  }, [step]);

  useEffect(() => {
    if (timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    },
    []
  );

  // The "not registered yet" note is only an FYI while the signup form opens, so
  // it clears itself after a few seconds instead of sitting there until the next
  // action. Only clears the message it set, so a newer error is never wiped.
  const flashNotice = (message: string) => {
    setError(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => {
      setError((prev) => (prev === message ? '' : prev));
    }, 5000);
  };

  const fetchServiceArea = async () => {
    setLocating(true);
    setLocError('');
    try {
      const loc = await fetchCurrentLocation();
      const area = areaFrom(loc.details) || loc.address;
      setForm((f) => ({ ...f, serviceArea: area, latitude: loc.latitude, longitude: loc.longitude }));
    } catch (e) {
      setLocError(e instanceof Error ? e.message : 'Could not fetch your location.');
    } finally {
      setLocating(false);
    }
  };

  const sendOtp = async (isSignup: boolean) => {
    if (!validPhone || sending) return;
    setError('');
    setSending(true);
    try {
      const res = await api.auth.requestOtp({
        phone: form.phone,
        role: 'provider',
        mode: isSignup ? 'signup' : 'login',
      });
      setDebugCode(res.debug_code || null);
      setDigits(Array(6).fill(''));
      setTimer(res.resend_after || 30);
      setStep(isSignup ? 'signup-otp' : 'otp');
    } catch (e) {
      if (!isSignup && isSignupRequired(e)) {
        // This number has never been signed up as a provider - show the form.
        setStep('signup');
        flashNotice(otpErrorMessage(e, UNREGISTERED_FALLBACK));
        return;
      }
      setError(otpErrorMessage(e, 'Could not send the OTP. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  const leaveOtpStep = () => {
    setStep(step === 'signup-otp' ? 'signup' : 'phone');
    setError('');
    setDebugCode(null);
    setDigits(Array(6).fill(''));
  };

  const setDigit = (i: number, v: string) => {
    const val = v.replace(/\D/g, '');
    if (val.length > 1) {
      const arr = val.slice(0, 6).split('');
      setDigits([...arr, ...Array(Math.max(0, 6 - arr.length)).fill('')]);
      inputs.current[Math.min(arr.length, 5)]?.focus();
      return;
    }
    const next = [...digits];
    next[i] = val;
    setDigits(next);
    if (val && i < 5) inputs.current[i + 1]?.focus();
  };

  const onKey = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
  };

  const verifyOtp = async () => {
    if (code.length !== 6 || verifying) return;
    setError('');
    setVerifying(true);
    const isSignup = step === 'signup-otp';
    try {
      const profession = form.profession.trim();
      const res = await api.auth.verifyOtp({
        phone: form.phone,
        code,
        role: 'provider',
        mode: isSignup ? 'signup' : 'login',
        name: isSignup ? form.name.trim() : undefined,
        email: isSignup ? form.email.trim() || undefined : undefined,
        profession: isSignup ? profession : undefined,
        experience: isSignup ? Number(form.experience) || 1 : undefined,
        serviceArea: isSignup ? form.serviceArea : undefined,
        service_radius_km: isSignup ? 60 : undefined,
        latitude: isSignup ? form.latitude : undefined,
        longitude: isSignup ? form.longitude : undefined,
        category_slug: isSignup ? categoryFor(profession) : undefined,
      });
      setApiToken(res.access_token);
      setProviderId(res.professional_id || null);
      registerPush('provider', (body) => api.provider.deviceToken(body.token, body.platform));
      navigate({ name: 'provider-home' });
    } catch (e) {
      if (!isSignup && isSignupRequired(e)) {
        setStep('signup');
        flashNotice(otpErrorMessage(e, UNREGISTERED_FALLBACK));
        return;
      }
      setError(
        otpErrorMessage(
          e,
          isSignup ? 'Could not create your account. Please try again.' : 'Incorrect OTP. Please try again.'
        )
      );
      setDigits(Array(6).fill(''));
      inputs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  };

  const nativeLogin = isNative && step === 'phone';
  const desktopWeb = !isNative;
  const prettyPhone = form.phone.replace(/^(\d{5})(\d{5})$/, '$1 $2');

  return (
    <div className={`min-h-0 flex-1 overflow-y-auto bg-[#f0fdf4] bg-[radial-gradient(ellipse_at_bottom_left,#a7f3d0,transparent_55%),radial-gradient(ellipse_at_top_right,#d1fae5,transparent_60%)] dark:bg-slate-950 dark:bg-none ${desktopWeb ? 'lg:bg-[#f1f6f3] lg:bg-none dark:lg:bg-slate-950' : ''}`}>
      <div className={`mx-auto grid min-h-full ${desktopWeb ? 'lg:place-items-center lg:px-8 lg:py-8' : ''}`}>
        <div className={`grid w-full ${desktopWeb ? 'lg:max-w-[70rem] lg:grid-cols-[minmax(0,1.07fr)_minmax(0,1fr)] lg:overflow-hidden lg:rounded-[2rem] lg:border lg:border-emerald-950/10 lg:bg-white lg:shadow-[0_24px_80px_-44px_rgba(4,46,36,0.34)] dark:lg:border-slate-700 dark:lg:bg-slate-900' : ''}`}>
        <section aria-labelledby="provider-auth-title" className={nativeLogin ? 'flex min-w-0 flex-col bg-[#0c0c0f]' : `flex min-w-0 flex-col pb-[max(1rem,var(--safe-area-bottom))] pl-[max(1rem,var(--safe-area-left))] pr-[max(1rem,var(--safe-area-right))] pt-[max(1rem,var(--safe-area-top))] sm:px-10 ${desktopWeb ? 'lg:px-8 lg:py-8 xl:px-11' : ''}`}>
          {nativeLogin ? (
            <NativeLoginHeader onBack={() => navigate({ name: 'provider-landing' })} />
          ) : (
            <header className={`mx-auto flex w-full max-w-[420px] flex-wrap items-center justify-between gap-2 ${desktopWeb ? 'lg:max-w-none' : ''}`}>
            <div className="flex items-center gap-2.5">
              <Logo size={38} />
              <Wordmark className="text-slate-950 dark:text-white" />
            </div>
            {!isNative && (
              <button
                type="button"
                onClick={() => navigate({ name: 'provider-landing' })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-emerald-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:text-emerald-300"
              >
                <ArrowLeft size={16} aria-hidden="true" /> {t("Back to partner home")}
              </button>
            )}
            </header>
          )}
          <div className="mx-auto flex w-full max-w-[420px] justify-end px-2 pt-2">
            <LanguageSwitch className={nativeLogin ? "text-white" : "text-emerald-900 dark:text-emerald-200"} />
          </div>
          <div className={nativeLogin ? `${nativeLoginPanel} dark:bg-slate-950` : `mx-auto my-auto w-full max-w-[420px] py-4 ${desktopWeb ? (step === 'signup' ? 'lg:max-w-none lg:pb-0 lg:pt-8' : 'lg:max-w-[23rem] lg:py-8') : ''}`}>
      {step === 'phone' ? (
        <div className="relative flex flex-1 flex-col animate-[slideUp_0.4s_ease-out]">
          <div className="mb-7">
            <h1 id="provider-auth-title" className={`text-[26px] font-extrabold leading-tight tracking-tight text-gray-900 dark:text-gray-100 ${desktopWeb ? 'lg:text-[2rem] xl:text-[2.25rem]' : ''}`}>{nativeLogin ? t("Welcome Back") : t("Log in as a partner")}</h1>
            <p className="mt-1.5 text-[15px] text-gray-500 dark:text-gray-400">
              {nativeLogin ? t("Everything you need, right at your fingertips") : t("Sign in to manage your jobs and earnings")}
            </p>
          </div>

          <Field
            id="provider-login-phone"
            icon={<Phone size={18} />}
            label={t("Mobile Number")}
            error={badPhone}
            errorText={badPhone ? t('Enter a valid 10-digit Indian mobile number') : undefined}
          >
            <span className="flex shrink-0 items-center gap-1.5 text-[15px] font-semibold text-gray-900 dark:text-gray-100">
              +91
              <span className="h-4 w-px bg-gray-300 dark:bg-gray-600" />
            </span>
            <input
              id="provider-login-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder={t("Enter mobile number")}
              autoFocus
              value={form.phone}
              onBlur={() => setPhoneTouched(true)}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              aria-invalid={badPhone}
              aria-describedby={badPhone ? 'provider-login-phone-error' : undefined}
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] font-medium tracking-wide text-gray-900 dark:text-gray-100 placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
            />
          </Field>

          {error && <ErrorNote>{t(error)}</ErrorNote>}

          <div className="mt-6">
            <PrimaryButton onClick={() => sendOtp(false)} disabled={!validPhone} loading={sending}>
              {t("Continue")}
            </PrimaryButton>
          </div>

          <p className="mt-5 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("Don't have an account?")}{' '}
            <button
              type="button"
              onClick={() => {
                setStep('signup');
                setError('');
                setPhoneTouched(false);
              }}
              className={textButton}
            >
              {t("Sign up")}
            </button>
          </p>

          {nativeLogin && <div className="mt-auto pt-8"><NativeLoginFooter /></div>}
        </div>
      ) : step === 'signup' ? (
        <div className="relative flex flex-1 flex-col animate-[slideUp_0.4s_ease-out]">
          <div className="mb-5">
            <h1 id="provider-auth-title" className={`text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white ${desktopWeb ? 'lg:text-[2rem] xl:text-[2.25rem]' : ''}`}>{t("Create your partner account")}</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t("Register to start earning with LuckySeva.")}</p>
          </div>

          <div className={`relative grid gap-2 ${desktopWeb ? 'lg:grid-cols-2 lg:gap-x-4 lg:gap-y-3' : ''}`}>
            <Field
              id="provider-name"
              icon={<User size={19} />}
              label={t("Full Name")}
              hideLabel
              compact
              error={!form.name.trim() && nameTouched}
              errorText={!form.name.trim() && nameTouched ? 'Full name is required' : undefined}
            >
              <input
                id="provider-name"
                type="text"
                autoComplete="name"
                placeholder={t("Full Name")}
                value={form.name}
                onBlur={() => setNameTouched(true)}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                aria-invalid={!form.name.trim() && nameTouched}
                aria-describedby={!form.name.trim() && nameTouched ? 'provider-name-error' : undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-gray-700 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </Field>

            <Field
              icon={<Mail size={19} />}
              label={t("Email Address")}
              id="provider-email"
              optional
              compact
              error={form.email.length > 0 && !validEmail}
              errorText={form.email.length > 0 && !validEmail ? t('Enter a valid email address') : undefined}
            >
              <input
                id="provider-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t("Email Address")}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                aria-invalid={form.email.length > 0 && !validEmail}
                aria-describedby={form.email.length > 0 && !validEmail ? 'provider-email-error' : undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-gray-700 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </Field>

            <Field
              id="provider-signup-phone"
              icon={<Phone size={19} />}
              label={t("Mobile Number")}
              hideLabel
              compact
              error={badPhone}
              errorText={badPhone ? t('Enter a valid 10-digit Indian mobile number') : undefined}
            >
              <input
                id="provider-signup-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder={t("Mobile Number")}
                value={form.phone}
                onBlur={() => setPhoneTouched(true)}
                onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                aria-invalid={badPhone}
                aria-describedby={badPhone ? 'provider-signup-phone-error' : undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] tracking-wide text-gray-700 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </Field>

            <Field
              id="provider-profession"
              icon={<Wrench size={19} />}
              label={t("Profession")}
              hideLabel
              compact
              error={professionTouched && !form.profession.trim()}
              errorText={professionTouched && !form.profession.trim() ? 'Profession is required' : undefined}
            >
              <input
                id="provider-profession"
                type="text"
                placeholder={t("Profession (e.g. Plumber)")}
                onBlur={() => setProfessionTouched(true)}
                value={form.profession}
                onChange={(e) => setForm({ ...form, profession: e.target.value })}
                aria-invalid={professionTouched && !form.profession.trim()}
                aria-describedby={professionTouched && !form.profession.trim() ? 'provider-profession-error' : undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-gray-700 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </Field>

            <Field
              icon={<Briefcase size={19} />}
              label={t("Years of Experience")}
              id="provider-experience"
              optional
              compact
            >
              <input
                id="provider-experience"
                type="text"
                inputMode="numeric"
                placeholder={t("Years of Experience")}
                value={form.experience}
                onChange={(e) => setForm({ ...form, experience: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-gray-700 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </Field>

            <Field
              icon={<MapPin size={19} />}
              label={t("Service Area")}
              id="provider-service-area"
              optional
              compact
              errorText={locError || undefined}
              right={
                <button
                  type="button"
                  onClick={fetchServiceArea}
                  disabled={locating}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90 disabled:opacity-50"
                  style={{ background: GREEN_SOFT }}
                  aria-label={t("Use my current location")}
                  title={t("Use my current location")}
                >
                  <LocateFixed size={16} style={{ color: GREEN }} className={locating ? 'animate-spin' : ''} />
                </button>
              }
            >
              <input
                id="provider-service-area"
                type="text"
                placeholder={t("Enter or Select Service Area")}
                value={form.serviceArea}
                onChange={(e) => setForm({ ...form, serviceArea: e.target.value })}
                aria-describedby={locError ? 'provider-service-area-error' : undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-gray-700 dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none"
              />
            </Field>
          </div>

          {error && <ErrorNote>{t(error)}</ErrorNote>}

          <div className="relative mt-5">
            <PrimaryButton
              onClick={() => {
                setNameTouched(true);
                setProfessionTouched(true);
                sendOtp(true);
              }}
              disabled={!validPhone || !form.name.trim() || !form.profession.trim() || (form.email.length > 0 && !validEmail)}
              loading={sending}
            >
              {t("Sign Up")}
            </PrimaryButton>
          </div>

          <p className="mt-3.5 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("Already have an account?")}{' '}
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setError('');
                setDebugCode(null);
                setNameTouched(false);
                setProfessionTouched(false);
                setPhoneTouched(false);
              }}
              className={textButton}
            >
              {t("Login")}
            </button>
          </p>


          <div className="relative text-center text-xs leading-relaxed text-slate-600 dark:text-slate-300">


            {t("How we use your information")}{' '}<PrivacyNotice role="partner" />
          </div>
        </div>
      ) : (
        <div className="relative flex flex-1 flex-col animate-[slideUp_0.4s_ease-out]">
          <BackBtn onClick={leaveOtpStep} />

          <div className="mb-7">
            <h1 id="provider-auth-title" className={`text-[26px] font-extrabold leading-tight tracking-tight text-gray-900 dark:text-gray-100 ${desktopWeb ? 'lg:text-[2rem] xl:text-[2.25rem]' : ''}`}>
              {t("Verify your number")}
            </h1>
            <p className="mt-1.5 text-[15px] text-gray-500 dark:text-gray-400">
              {t("We've sent a 6-digit OTP to")}{' '}
              <span className="whitespace-nowrap font-bold text-gray-900 dark:text-gray-100">+91 {prettyPhone}</span>
            </p>
          </div>

          <DevOtpHint
            code={debugCode}
            onFill={() => {
              if (!debugCode) return;
              setDigits(debugCode.split(''));
              inputs.current[debugCode.length - 1]?.focus();
            }}
          />

          <div className="grid grid-cols-6 gap-2">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => {
                  inputs.current[i] = el;
                }}
                value={d}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => onKey(i, e)}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label={t('OTP digit {number}', { number: i + 1 })}
                aria-describedby={error ? "partner-otp-error" : undefined}
                className={`h-14 w-full min-w-0 rounded-[16px] border-2 text-center text-xl font-extrabold text-gray-900 dark:text-gray-100 transition-all duration-150 focus:outline-none focus:ring-4 ${
                  error
                    ? 'border-red-400 bg-red-50/50 dark:border-red-500/60 dark:bg-red-900/20 focus:ring-red-100'
                    : d
                      ? 'bg-white dark:bg-gray-900 focus:border-emerald-500 focus:ring-emerald-500/10'
                      : 'bg-[#FAFAFA] dark:bg-gray-900 focus:border-emerald-500 focus:ring-emerald-500/10'
                }`}
                style={{
                  borderColor: !error && d ? GREEN : undefined,
                }}
              />
            ))}
          </div>
          <div id="partner-otp-error" role="alert" aria-atomic="true">
            {error && (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </p>
            )}
          </div>

          <div className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
            {timer > 0 ? (
              <p>
                {t("Resend OTP in")}{' '}
                <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                  00:{String(timer).padStart(2, '0')}
                </span>
              </p>
            ) : (
              <p>
                {t("Didn't receive the OTP?")}{' '}
                <button
                  type="button"
                  onClick={() => sendOtp(step === 'signup-otp')}
                  disabled={sending}
                  className={textButton}
                >
                  {sending ? 'Sending...' : t("Resend OTP")}
                </button>
              </p>
            )}
          </div>

          <div className="mt-7">
            <PrimaryButton onClick={verifyOtp} disabled={code.length !== 6} loading={verifying}>
              {t("Verify & Continue")}
            </PrimaryButton>
          </div>

          <div className="flex-1" />

          <button
            type="button"
            onClick={leaveOtpStep}
            className="mx-auto flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-gray-500 dark:text-gray-400 transition-colors hover:text-gray-800 dark:hover:text-gray-200"
          >
            <Pencil size={13} /> {t("Change mobile number")}
          </button>
        </div>
      )}
        </div>

        {!isNative && (
          <p className="relative mx-auto mt-5 w-full max-w-md px-6 text-center text-xs leading-5 text-slate-600 dark:text-slate-300">
            {t("Looking for home services instead?")}{' '}
            <a
              href={CUSTOMER_SITE_URL}
              className="font-semibold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
            >
              {t("Visit the customer site")}
            </a>
          </p>
        )}
        </section>

        {desktopWeb && (
          <aside className="relative isolate hidden min-h-[32rem] min-w-0 items-end overflow-hidden bg-[#163a31] p-8 lg:flex xl:p-11" aria-hidden="true">
            <img src={partnerPhoto} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b2b24] via-[#143b32]/55 to-transparent" />
            <p className="font-partner-display max-w-[13ch] text-[clamp(2.65rem,4vw,3.5rem)] font-semibold leading-[1.02] tracking-tight text-white">{t("Grow your business with LuckySeva.")}</p>
          </aside>
        )}
        </div>
      </div>
    </div>
  );
};

const PrimaryButton = ({
  children,
  onClick,
  disabled,
  loading,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
}) => {
  const { t } = useTranslation();
  return (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled || loading}
    aria-busy={loading}
    className="flex h-[54px] w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-white transition-all duration-200 focus-visible:ring-4 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 bg-emerald-700 enabled:hover:bg-emerald-800 focus-visible:ring-emerald-600/35"
  >
    {loading ? (
      <>
        <span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />
        <span className="sr-only">{t("Please wait…")}</span>
      </>
    ) : (
      <>
        {children} <ArrowRight aria-hidden="true" size={18} strokeWidth={2.4} />
      </>
    )}
  </button>
);
};

const Field = ({
  id,
  optional,
  icon,
  label,
  children,
  error,
  errorText,
  hideLabel,
  compact,
  right,
}: {
  id: string;
  optional?: boolean;
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  error?: boolean;
  errorText?: string;
  hideLabel?: boolean;
  compact?: boolean;
  right?: React.ReactNode;
}) => {
  const { t } = useTranslation();
  return (
  <div>
    <label htmlFor={id} className={`mb-1.5 items-baseline gap-2 text-[13px] font-semibold text-gray-700 dark:text-gray-200 ${hideLabel ? (isNative ? 'sr-only' : 'sr-only lg:not-sr-only lg:mb-1.5 lg:flex') : 'flex'}`}>
      {label}
      {optional && <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">{t("Optional")}</span>}
    </label>
    <div
      className={`flex items-center gap-3 rounded-[16px] border bg-white/90 dark:bg-gray-900 px-4 transition-all duration-200 focus-within:bg-white dark:focus-within:bg-gray-900 focus-within:ring-4 focus-within:ring-emerald-500/10 ${
        compact ? 'h-12' : 'h-[54px]'
      } ${error ? 'border-red-400 dark:border-red-500/60' : 'border-gray-200 dark:border-gray-700 focus-within:border-emerald-500'}`}
    >
      <span aria-hidden="true" className="shrink-0 text-gray-500 dark:text-gray-400">{icon}</span>
      {children}
      {right}
    </div>
    {errorText && <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-red-700 dark:text-red-300">{errorText}</p>}
  </div>
);
};

const BackBtn = ({ onClick }: { onClick: () => void }) => {
  const { t } = useTranslation();
  return (
  <button
    type="button"
    onClick={onClick}
    className="-ml-2 mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#FAFAFA] dark:bg-gray-900 text-gray-700 dark:text-gray-200 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800"
    aria-label={t("Back")}
  >
    <ArrowLeft size={20} />
  </button>
);
};

const ErrorNote = ({ children }: { children: React.ReactNode }) => (
  <p
    role="alert"
    className="mt-4 rounded-[14px] border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-900/20 px-4 py-2.5 text-center text-[13px] font-medium leading-snug text-red-600 dark:text-red-400"
  >
    {children}
  </p>
);
