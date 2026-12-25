import { AssistantLauncher } from '@/components/AssistantLauncher';
import { useTranslation } from '@/i18n/language';
import { ArrowRight, Bell, ChevronDown, MapPin, Search } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { isNative } from '@/utils/native';
import homePhoto from '@/assets/marketplace.webp';
import { useApp } from '@/context/app-context';

type Props = {
  locating: boolean;
  onLocationClick: () => void;
};

export function HomeHero({ locating, onLocationClick }: Props) {
  const { t } = useTranslation();
  const { customer, navigate } = useApp();
  const name = customer?.name?.trim().split(/\s+/)[0];

  return (
    <>
      <div className={`flex flex-wrap items-center gap-1.5 ${isNative ? '' : 'lg:hidden'}`}>
        <div className="mr-auto flex items-center gap-1 font-extrabold tracking-tight">
          <Logo size={28} className="hidden rounded-full min-[365px]:block" />
          <span>Lucky<span className="text-orange-700 dark:text-orange-400">Seva</span></span>
        </div>
        <AssistantLauncher />
        <LanguageSwitch />
        <button
          type="button"
          onClick={() => navigate({ name: 'notifications' })}
          aria-label={t('Notifications')}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-[var(--ls-border)] bg-[var(--ls-surface)] text-[var(--ls-text)] hover:border-[var(--ls-primary)]"
        >
          <Bell size={18} aria-hidden="true" />
        </button>
      </div>
    <section className="relative isolate overflow-hidden rounded-[1.5rem] bg-[var(--ls-tint)] px-4 py-3 text-[var(--ls-text)] sm:rounded-[2rem] sm:px-7 sm:py-7 lg:px-9 lg:py-8">
      <img
        src={homePhoto}
        alt=""
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-[56%] object-cover object-[66%_15%] sm:object-[right_15%] [mask-image:linear-gradient(to_right,transparent,black_38%)] dark:opacity-75"
      />
      <div className="flex min-w-0 items-center justify-between gap-3 w-[60%] sm:w-[53%]">
        <button
          type="button"
          onClick={onLocationClick}
          disabled={locating}
          className="inline-flex min-h-11 min-w-0 items-center gap-1 sm:gap-2 rounded-full border border-[var(--ls-border)] bg-[var(--ls-surface)] px-2 sm:px-3.5 text-start text-sm font-semibold text-[var(--ls-text)] hover:border-[var(--ls-primary)] disabled:opacity-70"
        >
          <MapPin size={16} className="shrink-0 text-[var(--ls-primary)]" aria-hidden="true" />
          <span className="truncate">
            {locating ? t('Finding your location…') : customer?.location || t('Choose your location')}
          </span>
          <ChevronDown size={15} className="shrink-0" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-2 sm:mt-5 sm:w-[53%] lg:mt-7">
        {name && <p className="w-[55%] sm:w-full wrap-anywhere text-sm font-semibold text-[var(--ls-primary)]">{t('Welcome back,')} {name}</p>}
        <h1 className="ls-home-title mt-1 w-[55%] sm:w-full text-[clamp(1.4rem,6.5vw,1.75rem)] sm:text-[clamp(1.8rem,3.8vw,3.5rem)] [font-family:var(--ls-display)] font-normal leading-[1.16] tracking-tight">
          {t('How can we help today?')}
        </h1>
        <button
          type="button"
          onClick={() => navigate({ name: 'search' })}
          className="mt-3 sm:mt-5 flex min-h-12 w-full max-w-lg items-center gap-3 rounded-full border border-[var(--ls-border)] bg-[var(--ls-surface)] px-4 py-2 text-start text-sm font-semibold text-[var(--ls-muted)] hover:border-[var(--ls-primary)] lg:min-h-14"
        >
          <Search size={19} className="shrink-0 text-[var(--ls-primary)]" aria-hidden="true" />
          <span className="min-w-0 flex-1">{t('Search for a service')}</span>
          <ArrowRight size={32} className="shrink-0 rounded-full bg-[var(--ls-primary)] p-1.5 text-[var(--ls-on-primary)]" aria-hidden="true" />
        </button>
      </div>
    </section>
    </>
  );
}
