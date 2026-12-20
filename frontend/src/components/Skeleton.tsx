import { useTranslation } from '@/i18n/language';

export function Skeleton({ count = 1 }: { count?: number }) {
  const { t } = useTranslation();
  return (
    <div role="status" className={count > 1 ? 'grid grid-cols-4 gap-3' : 'py-2'}>
      <span className="sr-only">{t('Loading…')}</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} aria-hidden="true" className="h-24 rounded-2xl bg-[var(--ls-tint)] motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
