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

  const desktopPosition = customerHome && !isNative ? 'lg:bottom-6 lg:right-6' : '';

  return (
    <button
      onClick={() => navigate({ name: 'assistant' })}
      aria-label={t("Open LuckySeva AI assistant")}
      title={t("Ask AI")}
      className={`fixed right-[max(1rem,var(--safe-area-right))] bottom-[calc(var(--safe-area-bottom)+5.5rem)] z-40 flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-700 text-sm font-semibold text-white shadow-lg shadow-emerald-900/25 ring-1 ring-white/30 transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${desktopPosition} ${customerHome ? 'min-w-12 lg:px-4' : 'px-4'}`}
    >
      {customerHome ? (
        <>
          <Sparkles size={23} aria-hidden="true" />
          <span className="hidden lg:inline">{t("Ask AI")}</span>
        </>
      ) : (
        <>
          <Sparkles size={17} />
          <span>{t("Ask")}</span>
        </>
      )}
    </button>
  );
};
