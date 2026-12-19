import { Languages } from 'lucide-react';
import { useTranslation } from '@/i18n/language';

export function LanguageSwitch({ className = '' }: { className?: string }) {
  const { language, setLanguage, t } = useTranslation();
  const next = language === 'hi' ? 'en' : 'hi';

  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      aria-label={t(next === 'hi' ? 'Switch to Hindi' : 'Switch to English')}
      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-current/20 px-2.5 text-sm font-semibold transition-colors hover:bg-current/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${className}`}
    >
      <Languages size={16} aria-hidden="true" />
      <span lang={next}>{next === 'hi' ? 'हिन्दी' : 'English'}</span>
    </button>
  );
}
