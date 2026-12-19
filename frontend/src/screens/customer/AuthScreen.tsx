import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useTranslation } from '@/i18n/language';
import { PrivacyNotice } from '@/components/PrivacyNotice';
import { useEffect, useRef, useState } from 'react';
import {
  Phone,
  ArrowRight,
  ArrowLeft,
  LockKeyhole,
  User,
  Mail,
  MapPin,
  LocateFixed,
} from 'lucide-react';
import { Logo, Wordmark } from '@/components/Logo';
import { NativeLoginFooter, NativeLoginHeader, nativeLoginPanel } from '@/components/NativeLoginBranding';
import { DevOtpHint } from '@/components/DevOtpHint';
import { useApp } from '@/context/app-context';
import { api, isSignupRequired, otpErrorMessage, setApiToken } from '@/services/api';
import { registerPush } from '@/services/push';
import { fetchCurrentLocation } from '@/services/location';
import { isNative } from '@/utils/native';
import cleaningPhoto from '@/assets/services/cleaning.jpg';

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
}) => {
  const { t } = useTranslation();
  return (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled || loading}
    aria-busy={loading}
    className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white transition-colors enabled:hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 ${focusRing}`}
  >
    {loading ? (
      <>
        <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
        {t("Please wait…")}
      </>
    ) : (
      <>{children} <ArrowRight aria-hidden="true" size={17} /></>
    )}
  </button>
);
};

const Field = ({
  id,
  icon,
  label,
  children,
  errorText,
  optional,
  right,
}: {
  id: string;
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  errorText?: string;
  optional?: boolean;
  right?: React.ReactNode;
}) => {
  const { t } = useTranslation();
  return (
  <div>
    <label htmlFor={id} className="mb-1.5 flex items-baseline gap-2 text-sm font-semibold text-slate-900">
      {label}
      {optional && <span className="text-xs font-medium text-emerald-800">{t("Optional")}</span>}
    </label>
    <div className={`flex h-[50px] items-center gap-3 rounded-xl border bg-white/90 px-3.5 transition-colors focus-within:ring-2 focus-within:ring-emerald-700/15 ${errorText ? 'border-red-500' : 'border-emerald-900/20 focus-within:border-emerald-700'}`}>
      <span aria-hidden="true" className="shrink-0 text-emerald-700">{icon}</span>
      {children}
      {right}
    </div>
    {errorText && <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-red-700">{errorText}</p>}
  </div>
);
};

const PhonePrefix = () => (
  <span aria-hidden="true" className="shrink-0 border-r border-slate-200 pr-3 text-sm font-semibold text-slate-800">+91</span>
);

const ErrorNote = ({ children }: { children: React.ReactNode }) => (
  <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">{children}</p>
);

import type { PublicSelection } from '@/context/app-context';

export const AuthScreen = ({ initialPhone, selection }: { initialPhone?: string; selection?: PublicSelection } = {}) => {
  const { t } = useTranslation();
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
      registerPush('customer', (body) => api.customer.deviceToken(body.token, body.platform));
      navigate(selection ? { name: 'booking', serviceId: selection.serviceId, selection } : { name: 'home' });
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
  const nativeLogin = isNative && enteringPhone;
  const desktopWeb = !isNative;
  const verifyingPhone = !signingUp && !enteringPhone;

  return (
    <div className={`scheme-light min-h-0 flex-1 overflow-y-auto bg-[#edf7ef] bg-[radial-gradient(ellipse_at_5%_90%,#d1fae5,transparent_58%),radial-gradient(ellipse_at_75%_0%,#ffedd5,transparent_65%)] text-slate-950 ${desktopWeb ? 'lg:bg-[#f1f6f3] lg:bg-none' : ''}`}>
      <div className={`mx-auto grid min-h-full ${desktopWeb ? 'lg:place-items-center lg:px-8 lg:py-8' : ''}`}>
        <div className={`grid w-full ${desktopWeb ? 'lg:max-w-[70rem] lg:grid-cols-[minmax(0,1.07fr)_minmax(0,1fr)] lg:overflow-hidden lg:rounded-[2rem] lg:border lg:border-emerald-950/10 lg:bg-white lg:shadow-[0_24px_80px_-44px_rgba(4,46,36,0.34)]' : ''}`}>
        <section
          aria-labelledby="customer-auth-title"
          className={nativeLogin ? 'flex min-w-0 flex-col bg-[#0c0c0f]' : `flex min-w-0 flex-col px-[max(1.25rem,var(--safe-area-left))] pb-[max(2rem,var(--safe-area-bottom))] pt-[max(1rem,var(--safe-area-top))] sm:px-10 ${desktopWeb ? 'lg:px-8 lg:py-8 xl:px-11' : ''}`}
        >
          {nativeLogin ? <NativeLoginHeader onBack={() => navigate({ name: 'landing' })} /> : (
            <header className={`mx-auto flex w-full max-w-[420px] flex-wrap items-center justify-between gap-x-4 gap-y-1 ${desktopWeb ? 'lg:max-w-none' : ''}`}>
              <div className="flex items-center gap-2.5">
                <Logo size={38} className="rounded-xl" />
                <Wordmark className="text-slate-950" />
              </div>
              {!isNative && (
                <button
                  type="button"
                  onClick={() => navigate({ name: 'landing' })}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-slate-600 hover:text-emerald-800 ${focusRing}`}
                >
                  <ArrowLeft aria-hidden="true" size={16} /> {t("Back to home")}
                </button>
              )}
            </header>
          )}

          <div className="mx-auto flex w-full max-w-[420px] justify-end px-2 pt-2">
            <LanguageSwitch className={nativeLogin ? "text-white" : "text-emerald-900 dark:text-emerald-200"} />
          </div>
          <div className={nativeLogin ? nativeLoginPanel : `mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center ${signingUp ? 'pt-3 sm:py-4' : 'pt-9 sm:pt-12'} ${desktopWeb ? (signingUp ? 'lg:max-w-none lg:pb-0 lg:pt-8' : 'lg:max-w-[23rem] lg:py-8') : ''}`}>
            <div className={signingUp ? 'mb-3 lg:mb-5' : 'mb-6 lg:mb-7'}>
              <h1 id="customer-auth-title" className={`text-[clamp(1.9rem,5vw,2.6rem)] font-bold leading-tight tracking-tight text-[#102c28] ${desktopWeb ? 'lg:text-[2rem] xl:text-[2.25rem]' : ''}`}>
                {enteringPhone ? (nativeLogin ? t("Welcome Back") : t("Log in to LuckySeva")) : signingUp ? t("Create your account") : t("Verify your number")}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
                {enteringPhone ? (nativeLogin ? t("Everything you need, right at your fingertips") : t("Log in with your mobile number.")) : signingUp ? 'Add your details to start booking home services.' : (
                  <>{t("Enter the 6-digit code sent to")} <strong className="whitespace-nowrap text-slate-950">+91 {prettyPhone}</strong>.</>
                )}
              </p>
            </div>

            <div className={signingUp ? `grid gap-2.5 ${desktopWeb ? 'lg:grid-cols-2 lg:gap-x-4 lg:gap-y-3' : ''}` : 'contents'}>
              {signingUp && (
                <>
                  <Field id="customer-name" icon={<User size={17} />} label={t("Full name")} errorText={!name.trim() && nameTouched ? t('Full name is required') : undefined}>
                    <input
                      id="customer-name"
                      type="text"
                      autoComplete="name"
                      placeholder={t("Enter your full name")}
                      value={name}
                      onBlur={() => setNameTouched(true)}
                      onChange={(e) => setName(e.target.value)}
                      aria-invalid={!name.trim() && nameTouched}
                      aria-describedby={!name.trim() && nameTouched ? 'customer-name-error' : undefined}
                      className={inputClass}
                    />
                  </Field>
                </>
              )}

              {!verifyingPhone && (
                <Field id="customer-phone" icon={<Phone size={17} />} label={t("Mobile number")} errorText={badPhone ? t('Enter a valid 10-digit Indian mobile number') : undefined}>
                  <PhonePrefix />
                  <input
                    id="customer-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder={t("10-digit mobile number")}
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
                <>
                  <Field id="customer-email" icon={<Mail size={17} />} label={t("Email address")} optional errorText={email.length > 0 && !validEmail ? t('Enter a valid email address') : undefined}>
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
                    label={t("Location")}
                    optional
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
                        aria-label={t("Use my current location")}
                        title={t("Use my current location")}
                      >
                        <LocateFixed size={18} aria-hidden="true" className={locating ? 'animate-spin motion-reduce:animate-none' : ''} />
                      </button>
                    }
                  >
                    <input
                      id="customer-location"
                      type="text"
                      placeholder={t("Enter your location")}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      aria-describedby={locError ? 'customer-location-error' : undefined}
                      className={inputClass}
                    />
                  </Field>
                </>
              )}
            </div>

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
                <div role="group" aria-label={t("Verification code")} className="grid grid-cols-6 gap-2 sm:gap-3">
                  {digits.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { inputs.current[i] = el; }}
                      value={digit}
                      onChange={(e) => setDigit(i, e.target.value)}
                      onKeyDown={(e) => onKey(i, e)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      aria-label={t('OTP digit {number}', { number: i + 1 })}
                      aria-invalid={!!error}
                      className={`h-13 w-full min-w-0 rounded-xl border text-center text-lg font-bold outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 ${error ? 'border-red-500 bg-red-50' : digit ? 'border-emerald-700 bg-emerald-50' : 'border-slate-300 bg-white'}`}
                    />
                  ))}
                </div>
              </>
            )}

            {error && <ErrorNote>{t(error)}</ErrorNote>}

            <div className="mt-5">
              {verifyingPhone ? (
                <PrimaryButton onClick={verifyOtp} disabled={code.length !== 6} loading={verifying}>
                  {t("Verify and continue")}
                </PrimaryButton>
              ) : signingUp ? (
                <PrimaryButton onClick={() => sendOtp(true)} disabled={!validPhone || !name.trim() || (email.length > 0 && !validEmail)} loading={sending}>
                  {t("Send verification code")}
                </PrimaryButton>
              ) : (
                <PrimaryButton onClick={() => sendOtp(false)} disabled={!validPhone} loading={sending}>
                  {nativeLogin ? t("Continue") : t("Send login code")}
                </PrimaryButton>
              )}
            </div>

            {verifyingPhone ? (
              <div className="mt-4 text-center text-sm text-slate-600">
                {timer > 0 ? (
                  <p className="py-3">{t("Resend code in")} <strong className="tabular-nums text-slate-900">00:{String(timer).padStart(2, '0')}</strong></p>
                ) : (
                  <button type="button" onClick={() => sendOtp(step === 'signup-otp')} disabled={sending} className={textButton}>
                    {sending ? 'Sending…' : t("Resend code")}
                  </button>
                )}
                <div>
                  <button type="button" onClick={leaveOtpStep} className={textButton}>{t("Change mobile number")}</button>
                </div>
              </div>
            ) : enteringPhone ? (
              <>
                <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                  <LockKeyhole size={15} aria-hidden="true" className="shrink-0 text-emerald-800" />
                  {t("We’ll send you a one-time verification code.")}
                </p>
                <p className="mt-5 border-t border-slate-200 pt-2 text-center text-sm text-slate-600">
                  {nativeLogin ? t("Don't have an account?") : t("New to LuckySeva?")}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setStep('signup');
                      setError('');
                      setPhoneTouched(false);
                    }}
                    className={textButton}
                  >
                    {nativeLogin ? t("Sign up") : t("Create an account")}
                  </button>
                </p>
                {nativeLogin && <div className="mt-auto pt-8"><NativeLoginFooter /></div>}
              </>
            ) : (
              <>
                <p className="mt-3 text-center text-sm text-slate-600">
                  {t("Already have an account?")}{' '}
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
                    {t("Log in")}
                  </button>
                </p>
                <div className="mt-2 border-t border-slate-200 pt-4 text-center text-xs leading-relaxed text-slate-600">
                  {t("How we use your information")}{' '}<PrivacyNotice role="customer" />
                </div>
              </>
            )}
          </div>
        </section>

        {desktopWeb && (
          <aside className="relative isolate hidden min-h-[32rem] min-w-0 items-end overflow-hidden bg-[#163a31] p-8 lg:flex xl:p-11" aria-hidden="true">
            <img src={cleaningPhoto} alt="" className="absolute inset-0 -z-20 size-full object-cover object-center" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b2b24] via-[#143b32]/50 to-transparent" />
            <p className="font-customer-display max-w-[12ch] text-[clamp(3rem,4vw,4rem)] leading-[0.99] tracking-tight text-white">{t("Home services, at your doorstep.")}</p>
          </aside>
        )}
        </div>
      </div>
    </div>
  );
};
