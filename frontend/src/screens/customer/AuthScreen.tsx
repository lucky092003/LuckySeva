import { useEffect, useRef, useState } from 'react';
import {
  Phone,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  LockKeyhole,
  User,
  Mail,
  MapPin,
  LocateFixed,
} from 'lucide-react';
import { Logo, Wordmark } from '@/components/Logo';
import { DevOtpHint } from '@/components/DevOtpHint';
import { useApp } from '@/context/app-context';
import { api, isSignupRequired, otpErrorMessage, setApiToken } from '@/services/api';
import { registerPush } from '@/services/push';
import { fetchCurrentLocation } from '@/services/location';
import { isNative } from '@/utils/native';
import authHero from '@/assets/customer-auth-hero.webp';
import acRepairPhoto from '@/assets/services/ac-repair.jpg';
import plumbingPhoto from '@/assets/services/plumber.jpg';
import electricalPhoto from '@/assets/services/electrician.jpg';

const featuredServices = [
  { name: 'AC repair', photo: acRepairPhoto },
  { name: 'Plumbing', photo: plumbingPhoto },
  { name: 'Electrical', photo: electricalPhoto },
];

const phoneRegex = /^[6-9]\d{9}$/;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Shown only if a backend answers with the signup_required code but no message.
const UNREGISTERED_FALLBACK = 'This number is not registered yet. Please sign up first.';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';
const textButton = `min-h-11 rounded-sm font-semibold text-emerald-800 hover:underline underline-offset-4 disabled:opacity-60 ${focusRing}`;
const inputClass = 'h-full min-w-0 flex-1 bg-transparent text-base text-slate-950 placeholder:text-slate-500 focus:outline-none';

const PrimaryButton = ({
  children,
  onClick,
  disabled,
  loading,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  loading: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled || loading}
    aria-busy={loading}
    className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white transition-colors enabled:hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-100 disabled:text-emerald-900/70 ${focusRing}`}
  >
    {loading ? (
      <>
        <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
        Please wait…
      </>
    ) : (
      <>{children} <ArrowRight aria-hidden="true" size={17} /></>
    )}
  </button>
);

const Field = ({
  id,
  icon,
  label,
  children,
  errorText,
  right,
}: {
  id: string;
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  errorText?: string;
  right?: React.ReactNode;
}) => (
  <div>
    <label htmlFor={id} className="mb-1.5 flex items-baseline gap-2 text-sm font-semibold text-slate-900">
      {label}
    </label>
    <div className={`flex h-12 items-center gap-3 rounded-xl border bg-white px-3.5 transition-colors focus-within:ring-2 focus-within:ring-emerald-700/15 ${errorText ? 'border-red-500' : 'border-slate-300 focus-within:border-emerald-700'}`}>
      <span aria-hidden="true" className="shrink-0 text-slate-500">{icon}</span>
      {children}
      {right}
    </div>
    {errorText && <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-red-700">{errorText}</p>}
  </div>
);

const PhonePrefix = () => (
  <span aria-hidden="true" className="shrink-0 border-r border-slate-200 pr-3 text-sm font-semibold text-slate-800">+91</span>
);

const ErrorNote = ({ children }: { children: React.ReactNode }) => (
  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">{children}</p>
);

export const AuthScreen = ({ initialPhone }: { initialPhone?: string } = {}) => {
  const { navigate, setCustomer } = useApp();
  const [step, setStep] = useState<'phone' | 'signup' | 'otp' | 'signup-otp'>('phone');
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [timer, setTimer] = useState(30);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [debugCode, setDebugCode] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const noticeTimer = useRef<number | null>(null);

  const validPhone = phoneRegex.test(phone);
  const validEmail = emailRegex.test(email.trim());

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

  const sendOtp = async (isSignup: boolean) => {
    if (!validPhone || sending) return;
    setError('');
    setSending(true);
    try {
      const res = await api.auth.requestOtp({
        phone,
        role: 'customer',
        mode: isSignup ? 'signup' : 'login',
      });
      setDebugCode(res.debug_code || null);
      setDigits(Array(6).fill(''));
      setTimer(res.resend_after || 30);
      setStep(isSignup ? 'signup-otp' : 'otp');
    } catch (e) {
      if (!isSignup && isSignupRequired(e)) {
        // Nobody signed up with this number yet - take them to the signup form.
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

  const code = digits.join('');

  const verifyOtp = async () => {
    if (code.length !== 6 || verifying) return;
    setError('');
    setVerifying(true);
    const isSignup = step === 'signup-otp';
    try {
      const res = await api.auth.verifyOtp({
        phone,
        code,
        role: 'customer',
        mode: isSignup ? 'signup' : 'login',
        name: isSignup ? name.trim() : undefined,
        email: isSignup ? email.trim() || undefined : undefined,
        location: isSignup ? location || undefined : undefined,
      });
      setApiToken(res.access_token);
      const profile = res.profile;
      setCustomer({
        name: profile?.name || name.trim(),
        phone: profile?.phone || phone,
        email: profile?.email || email || '',
        location: profile?.location || location || '',
      });
      registerPush((body) => api.customer.deviceToken(body.token, body.platform));
      navigate({ name: 'home' });
    } catch (e) {
      if (!isSignup && isSignupRequired(e)) {
        // The number vanished from the database between the OTP and this verify.
        setStep('signup');
        flashNotice(otpErrorMessage(e, UNREGISTERED_FALLBACK));
        return;
      }
      setError(otpErrorMessage(e, 'Incorrect OTP. Please try again.'));
      setDigits(Array(6).fill(''));
      inputs.current[0]?.focus();
    } finally {
      setVerifying(false);
    }
  };

  const prettyPhone = phone.replace(/^(\d{5})(\d{5})$/, '$1 $2');
  // Only complain after the user leaves the field / tries to move on, never while
  // they are still typing the remaining digits of a 10-digit number.
  const badPhone = phoneTouched && phone.length > 0 && !validPhone;

  const signingUp = step === 'signup';
  const enteringPhone = step === 'phone';
  const verifyingPhone = !signingUp && !enteringPhone;

  return (
    <div className="scheme-light flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#edf5f0] text-slate-950 lg:bg-[radial-gradient(ellipse_at_top_left,#cee7d8,#edf5f0_58%)] lg:px-8 lg:py-8">
      <div className="mx-auto grid min-h-full w-full max-w-[1120px] lg:my-auto lg:min-h-0 lg:shrink-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:overflow-hidden lg:rounded-[32px] lg:border lg:border-emerald-900/10 lg:bg-white lg:shadow-[0_24px_64px_-36px_rgba(12,56,39,0.45)]">
        <section
          aria-labelledby="customer-auth-title"
          className="relative isolate flex min-w-0 flex-col pr-[max(1rem,var(--safe-area-right))] pl-[max(1rem,var(--safe-area-left))] pb-[max(1.5rem,var(--safe-area-bottom))] pt-[max(1rem,var(--safe-area-top))] sm:px-10 lg:px-8 lg:py-5 xl:px-10"
        >
          <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-[calc(9.5rem+var(--safe-area-top))] bg-gradient-to-br from-[#0f172a] via-[#102c28] to-[#14533c] lg:hidden" />
          <header className="mx-auto flex min-h-11 w-full max-w-[448px] flex-wrap items-center justify-between gap-x-3 gap-y-1 lg:max-w-none lg:border-b lg:border-emerald-900/10 lg:pb-4">
            <div className="flex items-center gap-2.5">
              <Logo size={38} className="rounded-xl" />
              <Wordmark className="text-white lg:text-slate-950" />
            </div>
            {!isNative && (
              <button
                type="button"
                onClick={() => navigate({ name: 'landing' })}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 lg:border-emerald-800/20 lg:bg-white/70 lg:text-emerald-900 lg:hover:bg-white lg:focus-visible:outline-emerald-700"
              >
                <ArrowLeft aria-hidden="true" size={16} /> Back to home
              </button>
            )}
          </header>

          <div className="mx-auto my-4 w-full max-w-[448px] rounded-3xl border border-emerald-900/10 bg-white p-5 shadow-[0_16px_40px_-24px_rgba(15,61,45,0.32)] sm:p-8 lg:my-auto lg:max-w-[400px] lg:rounded-none lg:border-0 lg:px-0 lg:py-5 lg:shadow-none">
            <div className="mb-4">
              <h1 id="customer-auth-title" className="font-customer-display text-[clamp(2.2rem,5vw,3rem)] leading-[1.05] tracking-tight text-[#102c28]">
                {enteringPhone ? 'Log in to LuckySeva' : signingUp ? 'Create your account' : 'Verify your number'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
                {enteringPhone ? 'Log in with your mobile number.' : signingUp ? 'Add your details to start booking home services.' : (
                  <>Enter the 6-digit code sent to <strong className="whitespace-nowrap text-slate-950">+91 {prettyPhone}</strong>.</>
                )}
              </p>
            </div>

            {signingUp && (
              <div className="mb-3">
                <Field id="customer-name" icon={<User size={17} />} label="Full name" errorText={!name.trim() && nameTouched ? 'Full name is required' : undefined}>
                  <input
                    id="customer-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={name}
                    onBlur={() => setNameTouched(true)}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={!name.trim() && nameTouched}
                    aria-describedby={!name.trim() && nameTouched ? 'customer-name-error' : undefined}
                    className={inputClass}
                  />
                </Field>
              </div>
            )}

            {!verifyingPhone && (
              <Field id="customer-phone" icon={<Phone size={17} />} label="Mobile number" errorText={badPhone ? 'Enter a valid 10-digit Indian mobile number' : undefined}>
                <PhonePrefix />
                <input
                  id="customer-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="10-digit mobile number"
                  value={phone}
                  onBlur={() => setPhoneTouched(true)}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  aria-invalid={badPhone}
                  aria-describedby={badPhone ? 'customer-phone-error' : undefined}
                  className={inputClass}
                />
              </Field>
            )}

            {signingUp && (
              <details className="group mt-3 rounded-xl border border-emerald-900/15 bg-emerald-50/50">
                <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-emerald-950 [&::-webkit-details-marker]:hidden ${focusRing}`}>
                  <span className="flex-1">
                    Email and location <span className="font-normal text-slate-600">(optional)</span>
                    {email.length > 0 && !validEmail && (
                      <span className="block text-xs font-medium text-red-700 group-open:hidden">Expand to correct your email address.</span>
                    )}
                  </span>
                  <ChevronDown size={16} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
                </summary>
                <div className="space-y-3 px-3 pb-3 pt-1">
                  <Field id="customer-email" icon={<Mail size={17} />} label="Email address" errorText={email.length > 0 && !validEmail ? 'Enter a valid email address' : undefined}>
                    <input
                      id="customer-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-invalid={email.length > 0 && !validEmail}
                      aria-describedby={email.length > 0 && !validEmail ? 'customer-email-error' : undefined}
                      className={inputClass}
                    />
                  </Field>

                  <Field
                    id="customer-location"
                    icon={<MapPin size={17} />}
                    label="Location"
                      errorText={locError || undefined}
                    right={
                      <button
                        type="button"
                        onClick={async () => {
                          setLocating(true);
                          setLocError('');
                          try {
                            const loc = await fetchCurrentLocation();
                            setLocation(loc.address);
                          } catch (e) {
                            setLocError(
                              e instanceof Error
                                ? e.message
                                : 'Could not fetch your location. Please try again or type it manually.'
                            );
                          } finally {
                            setLocating(false);
                          }
                        }}
                        disabled={locating}
                        className={`-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 ${focusRing}`}
                        aria-label="Use my current location"
                        title="Use my current location"
                      >
                        <LocateFixed size={18} aria-hidden="true" className={locating ? 'animate-spin motion-reduce:animate-none' : ''} />
                      </button>
                    }
                  >
                    <input
                      id="customer-location"
                      type="text"
                      placeholder="Enter your location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      aria-describedby={locError ? 'customer-location-error' : undefined}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </details>
            )}

            {verifyingPhone && (
              <>
                <DevOtpHint
                  code={debugCode}
                  onFill={() => {
                    if (!debugCode) return;
                    setDigits(debugCode.split(''));
                    inputs.current[debugCode.length - 1]?.focus();
                  }}
                />
                <div role="group" aria-label="Verification code" className="grid grid-cols-6 gap-2 sm:gap-3">
                  {digits.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { inputs.current[i] = el; }}
                      value={digit}
                      onChange={(e) => setDigit(i, e.target.value)}
                      onKeyDown={(e) => onKey(i, e)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      aria-label={`OTP digit ${i + 1}`}
                      aria-invalid={!!error}
                      className={`h-13 w-full min-w-0 rounded-xl border text-center text-lg font-bold outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 ${error ? 'border-red-500 bg-red-50' : digit ? 'border-emerald-700 bg-emerald-50' : 'border-slate-300 bg-white'}`}
                    />
                  ))}
                </div>
              </>
            )}

            {error && <ErrorNote>{error}</ErrorNote>}

            <div className="mt-5">
              {verifyingPhone ? (
                <PrimaryButton onClick={verifyOtp} disabled={code.length !== 6} loading={verifying}>
                  Verify and continue
                </PrimaryButton>
              ) : (
                <PrimaryButton
                  onClick={() => sendOtp(signingUp)}
                  disabled={!validPhone || (signingUp && (!name.trim() || (email.length > 0 && !validEmail)))}
                  loading={sending}
                >
                  Send OTP
                </PrimaryButton>
              )}
            </div>

            {verifyingPhone ? (
              <div className="mt-4 text-center text-sm text-slate-600">
                {timer > 0 ? (
                  <p className="py-3">Resend code in <strong className="tabular-nums text-slate-900">00:{String(timer).padStart(2, '0')}</strong></p>
                ) : (
                  <button type="button" onClick={() => sendOtp(step === 'signup-otp')} disabled={sending} className={textButton}>
                    {sending ? 'Sending…' : 'Resend code'}
                  </button>
                )}
                <div>
                  <button type="button" onClick={leaveOtpStep} className={textButton}>Change mobile number</button>
                </div>
              </div>
            ) : enteringPhone ? (
              <>
                <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                  <LockKeyhole size={15} aria-hidden="true" className="shrink-0 text-emerald-800" />
                  We’ll send a 6-digit code to this number.
                </p>
                <p className="mt-5 border-t border-slate-200 pt-2 text-center text-sm text-slate-600">
                  New to LuckySeva?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setStep('signup');
                      setError('');
                      setPhoneTouched(false);
                    }}
                    className={textButton}
                  >
                    Create an account
                  </button>
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-center text-sm text-slate-600">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setStep('phone');
                      setError('');
                      setDebugCode(null);
                      setNameTouched(false);
                      setPhoneTouched(false);
                    }}
                    className={textButton}
                  >
                    Log in
                  </button>
                </p>
                <p className="mt-1 border-t border-slate-200 pt-3 text-center text-xs leading-relaxed text-slate-600">
                  By creating an account, you agree to our <strong>Terms</strong> and <strong>Privacy Policy</strong>.
                </p>
              </>
            )}
          </div>
        </section>

        <aside className="hidden min-w-0 flex-col bg-[#102c28] text-white lg:flex">
          <div className="relative isolate flex min-h-[320px] flex-1 items-end overflow-hidden px-8 pb-7 xl:px-10">
            <img src={authHero} alt="" className="absolute inset-0 -z-20 size-full object-cover object-center" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#102c28] via-[#102c28]/15 to-transparent" />
            <div>
              <p className="font-customer-display max-w-[12ch] text-[clamp(2.75rem,4.5vw,4rem)] leading-none tracking-tight">
                Home services, at your doorstep.
              </p>
              <p className="mt-3 max-w-[32ch] text-sm leading-6 text-emerald-50">
                Book cleaning, repairs and everyday help for your home in one place.
              </p>
            </div>
          </div>
          {enteringPhone && (
            <div className="px-8 pb-5 xl:px-10">
              <p className="mb-3 border-t border-white/20 pt-5 text-sm font-semibold text-emerald-50">More home services</p>
              <ul className="grid grid-cols-3 gap-3">
                {featuredServices.map(({ name, photo }) => (
                  <li key={name} className="overflow-hidden rounded-xl border border-white/20 bg-white/10">
                    <img src={photo} alt="" className="h-16 w-full object-cover" />
                    <span className="block px-2 py-2 text-center text-xs font-semibold sm:text-sm">{name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
