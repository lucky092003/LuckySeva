import { useTranslation } from '@/i18n/language';
import { Sparkles } from 'lucide-react';
import { useApp } from '@/context/app-context';
import { isNative } from '@/utils/native';

export const AssistantLauncher = () => {
  const { t } = useTranslation();
  const { role, screen, navigate } = useApp();
  const customerHome = screen.name === 'home';
  if (role === 'admin' || (!customerHome && screen.name !== 'provider-home')) {
    return null;
  }

  const position = isNative
    ? 'inline-flex'
    : 'inline-flex 2xl:fixed 2xl:bottom-6 2xl:right-6 2xl:z-40';

  return (
    <button
      type="button"
      onClick={() => navigate({ name: 'assistant' })}
      aria-label={t('Open LuckySeva AI assistant')}
      title={t('Ask AI')}
      className={`${position} min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--ls-primary)] px-2 text-sm font-semibold text-[var(--ls-on-primary)] shadow-sm transition hover:brightness-95 sm:px-4`}
    >
      <Sparkles size={19} aria-hidden="true" />
      <span className="hidden sm:inline lg:max-xl:hidden">{t('Ask AI')}</span>
    </button>
  );
};
