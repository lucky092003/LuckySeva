import { useTranslation } from '@/i18n/language';
import * as Icons from 'lucide-react';
import { useApp } from '@/context/app-context';
import { api } from '@/services/api';
import { TopBar } from '@/components/PhoneShell';
import { Button, Card, Spinner, EmptyState } from '@/components/ui';
import { inr } from '@/utils/format';
import { useEffect, useState } from 'react';
import type { Category, Service } from '@/types';

type CategoryResult =
  | { slug: string; status: 'ready'; category: Category; services: Service[] }
  | { slug: string; status: 'failed' };

export function CategoryLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 px-4 py-10 text-center">
      <p role="alert" className="font-semibold text-gray-900 dark:text-gray-100">{t("Could not load services in this category.")}</p>
      <Button className="min-h-11" onClick={onRetry}>{t("Retry")}</Button>
    </div>
  );
}

export const CategoryScreen = ({ slug }: { slug: string }) => {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const [result, setResult] = useState<CategoryResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const current = result?.slug === slug ? result : null;
  const category = current?.status === 'ready' ? current.category : null;
  const services = current?.status === 'ready' ? current.services : [];

  useEffect(() => {
    let active = true;
    api.catalog
      .category(slug)
      .then((res) => {
        if (active) setResult({ slug, status: 'ready', category: res.category, services: res.services });
      })
      .catch(() => {
        if (active) setResult({ slug, status: 'failed' });
      });
    return () => { active = false; };
  }, [slug, attempt]);

  const retry = () => {
    setResult(null);
    setAttempt((value) => value + 1);
  };

  const color = category?.color || '#10b981';
  const Icon = category
    ? (Icons as unknown as Record<string, React.ComponentType<{ size?: number }>>)[category.icon] || Icons.Circle
    : Icons.Circle;

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <TopBar title={category?.name || 'Category'} />
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar">
        {category && (
          <div className="flex items-center gap-3 bg-white px-5 lg:px-6 py-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: color + '18' }}>
              <Icon size={28} />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">{t(category.name)}</h2>
              <p className="text-xs text-gray-500">{category.description}</p>
            </div>
          </div>
        )}
        <div className="px-5 lg:px-6 py-4">
          <h3 className="mb-3 text-sm font-bold text-gray-900">{t("All Services")}</h3>
          {!current ? (
            <Spinner className="py-10" />
          ) : current.status === 'failed' ? (
            <CategoryLoadError onRetry={retry} />
          ) : services.length === 0 ? (
            <EmptyState icon={<Icons.Wrench size={28} />} title={t("No services yet")} subtitle="Check back soon for new offerings." />
          ) : (
            <div className="space-y-3">
              {services.map((svc) => (
                <Card
                  key={svc.id}
                  onClick={() => navigate({ name: 'service', id: svc.id })}
                  className="flex items-center gap-4 p-4"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: color + '18' }}>
                    <Icon size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-gray-900">{t(svc.name)}</p>
                    <p className="truncate text-xs text-gray-500">{svc.description}</p>
                    <div className="mt-1 flex items-center gap-3">
                      <span className="text-[11px] text-gray-400">
                        <Icons.Clock size={11} className="mr-1 inline" />
                        {svc.estimated_duration}
                      </span>
                      {svc.popular && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-600">{t("Popular")}</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-gray-400">{t("from")}</p>
                    <p className="text-sm font-bold" style={{ color }}>{inr(svc.starting_price)}</p>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
