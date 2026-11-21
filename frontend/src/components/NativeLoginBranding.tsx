import { ArrowLeft, Heart, Shield, Users, Zap } from 'lucide-react';
import { Logo } from '@/components/Logo';

export const nativeLoginPanel = 'mx-auto flex w-full flex-1 flex-col rounded-t-[30px] bg-white px-[max(1.5rem,var(--safe-area-left))] pr-[max(1.5rem,var(--safe-area-right))] pt-8 pb-[max(1.75rem,var(--safe-area-bottom))]';

export const NativeLoginHeader = ({ onBack }: { onBack?: () => void }) => (
  <header className="relative flex shrink-0 flex-col items-center bg-[#0c0c0f] px-6 pb-16 pt-[max(3rem,var(--safe-area-top))]">
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute -left-20 -top-20 h-64 w-64 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(16,185,129,0.5) 0%, rgba(16,185,129,0) 70%)' }}
      />
      <div
        className="absolute -right-16 top-2 h-72 w-72 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(52,211,153,0.35) 0%, rgba(52,211,153,0) 70%)' }}
      />
      <div
        className="absolute bottom-0 left-1/2 h-44 w-96 -translate-x-1/2 blur-2xl"
        style={{ background: 'radial-gradient(55% 65% at 50% 100%, rgba(16,185,129,0.45) 0%, rgba(16,185,129,0) 100%)' }}
      />
      <svg className="absolute inset-x-0 bottom-0" width="100%" height="90" viewBox="0 0 375 90" preserveAspectRatio="none">
        <defs>
          <linearGradient id="native-auth-glow-wave" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#34D399" stopOpacity="0.65" />
            <stop offset="1" stopColor="#10B981" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <path
          d="M0 64 C 70 40, 150 78, 230 58 C 300 41, 350 62, 375 46 L 375 90 L 0 90 Z"
          fill="url(#native-auth-glow-wave)"
        />
      </svg>
    </div>

    {onBack && (
      <button
        type="button"
        aria-label="Back to landing page"
        onClick={onBack}
        className="absolute left-[max(1rem,var(--safe-area-left))] top-[max(0.75rem,var(--safe-area-top))] z-10 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white focus-visible:outline-2 focus-visible:outline-white"
      >
        <ArrowLeft size={20} aria-hidden="true" />
      </button>
    )}

    <div className="relative rounded-full ring-8 ring-emerald-900/60">
      <Logo size={80} className="rounded-full" />
    </div>
  </header>
);

export const NativeLoginFooter = () => (
  <div
    className="mt-1 flex items-start justify-between gap-1.5 rounded-[18px] bg-emerald-50 dark:bg-emerald-950 border border-emerald-100 dark:border-emerald-900 px-2 py-3.5"
  >
    {[
      { Icon: Shield, label: 'Trusted Services' },
      { Icon: Zap, label: 'Fast & Easy' },
      { Icon: Users, label: 'For Everyone' },
      { Icon: Heart, label: 'Growth Partner' },
    ].map(({ Icon, label }) => (
      <div key={label} className="flex min-h-[44px] flex-1 flex-col items-center gap-1.5 px-1 text-center">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full"
          style={{ background: '#D1FAE5' }}
        >
          <Icon size={15} strokeWidth={2.2} className="text-emerald-700" />
        </span>
        <span className="text-[9px] font-semibold leading-tight text-gray-600 dark:text-gray-300">{label}</span>
      </div>
    ))}
  </div>
);
