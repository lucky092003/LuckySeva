import { useTranslation } from '@/i18n/language';
import { useState, useEffect, useMemo, useRef } from 'react';
import * as Icons from 'lucide-react';
import { useApp } from '@/context/app-context';
import { api } from '@/services/api';
import { Card, Spinner, EmptyState, Stars, Badge, Avatar } from '@/components/ui';
import { inr } from '@/utils/format';
import type { Service, Professional, Category } from '@/types';

// Substrings only — each one has to match a service or category name below, or
// the chip silently returns nothing.
const TRENDING = ['AC Service', 'Deep Cleaning', 'Plumber', 'Mens Haircut', 'House Shifting'];

export const SearchLoadError = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation();
  return (
  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
    <p role="alert" className="text-sm font-semibold text-gray-900 dark:text-gray-100">
      {t("Could not load the service catalog.")}
    </p>
    <button
      type="button"
      onClick={onRetry}
      className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
    >
      {t("Retry")}
    </button>
  </div>
);
};

export const SearchScreen = () => {
  const { t } = useTranslation();
  const { navigate, back, screen } = useApp();
  const query = screen.name === 'search' ? screen.q || '' : '';
  const setQuery = (q: string) => navigate({ name: 'search', q });
  const input = useRef<HTMLInputElement>(null);
  const clearSearch = () => {
    setQuery('');
    input.current?.focus();
  };
  const [services, setServices] = useState<Service[]>([]);
  const [pros, setPros] = useState<Professional[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([api.catalog.services(), api.catalog.professionals(), api.catalog.categories()])
      .then(([s, p, c]) => {
        if (!active) return;
        setServices(s);
        setPros(p);
        setCategories(c);
      })
      .catch(() => { if (active) setLoadFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  const retry = () => {
    setLoadFailed(false);
    setLoading(true);
    setAttempt((value) => value + 1);
  };

  const q = query.toLowerCase().trim();
  const matchedServices = useMemo(
    () => (q ? services.filter((s) => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)) : []),
    [q, services]
  );
  const matchedPros = useMemo(
    () => (q ? pros.filter((p) => p.name.toLowerCase().includes(q) || p.skills.some((sk) => sk.toLowerCase().includes(q)) || p.category_slug.includes(q)) : []),
    [q, pros]
  );
  const matchedCats = useMemo(
    () => (q ? categories.filter((c) => c.name.toLowerCase().includes(q)) : categories),
    [q, categories]
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-gray-50">
      <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-2 px-3 pt-4 sm:gap-3 sm:px-6 lg:pt-7">
        <button type="button" aria-label={t("Back")} onClick={back} className="grid size-11 shrink-0 place-items-center rounded-xl text-gray-700 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:text-gray-200 dark:hover:bg-gray-800">
          <Icons.ChevronLeft size={22} aria-hidden="true" />
        </button>
        <div className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 rounded-xl border border-gray-200 bg-white pl-3.5 pr-1 shadow-sm focus-within:border-emerald-700 focus-within:ring-1 focus-within:ring-emerald-700 dark:border-gray-800 dark:bg-gray-900">
          <Icons.Search size={19} className="shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
          <input
            ref={input}
            aria-label={t("Search services, categories and professionals")}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("What service do you need?")}
            className="h-[50px] min-w-0 flex-1 bg-transparent text-base text-gray-900 placeholder:text-gray-600 focus:outline-none dark:text-gray-100 dark:placeholder:text-gray-400"
          />
          {query && (
            <button type="button" aria-label={t("Clear search")} onClick={clearSearch} className="grid size-11 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-emerald-600 dark:text-gray-300 dark:hover:bg-gray-800">
              <Icons.X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col overflow-y-auto wrap-anywhere px-4 py-4 sm:px-6">
        {loading && <Spinner className="py-12" />}
        {loadFailed && <SearchLoadError onRetry={retry} />}

        {!q && !loading && !loadFailed && (
          <>
            {/* Trending searches */}
            <div className="mb-5">
              <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Trending Searches")}</h3>
              <div className="flex flex-wrap gap-2">
                {TRENDING.map((t) => (
                  <button
                    key={t}
                    onClick={() => setQuery(t)}
                    className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-medium text-gray-700 shadow-sm"
                  >
                    <Icons.TrendingUp size={13} className="text-emerald-500" />
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {!loading && !loadFailed && matchedCats.length > 0 && (
          <div className="mb-5">
            <h3 className="mb-2 text-sm font-bold text-gray-900">
              {q ? `Categories (${matchedCats.length})` : 'Browse Categories'}
            </h3>
            <div className="space-y-2">
              {matchedCats.map((cat) => {
                const Icon = (Icons as unknown as Record<string, React.ComponentType<{ size?: number }>>)[cat.icon] || Icons.Circle;
                return (
                  <Card key={cat.id} onClick={() => navigate({ name: 'category', slug: cat.slug })} className="flex items-center gap-3 p-3.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: cat.color + '18' }}>
                      <Icon size={20} />
                    </div>
                    <span className="flex-1 text-sm font-semibold text-gray-900">{t(cat.name)}</span>
                    <Icons.ChevronRight size={16} className="text-gray-300" />
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {q && !loading && !loadFailed && (
          <>
            {/* Matched services */}
            {matchedServices.length > 0 && (
              <div className="mb-5">
                <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Services (")}{matchedServices.length})</h3>
                <div className="space-y-2">
                  {matchedServices.map((svc) => {
                    const cat = categories.find((c) => c.id === svc.category_id);
                    const Icon = cat ? (Icons as unknown as Record<string, React.ComponentType<{ size?: number }>>)[cat.icon] || Icons.Circle : Icons.Circle;
                    return (
                      <Card key={svc.id} onClick={() => navigate({ name: 'service', id: svc.id })} className="flex items-center gap-3 p-3.5">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: (cat?.color || '#10b981') + '18' }}>
                          <Icon size={20} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-gray-900">{t(svc.name)}</p>
                          <p className="truncate text-xs text-gray-600">{cat?.name}</p>
                        </div>
                        <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">{inr(svc.starting_price)}</span>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Matched professionals */}
            {matchedPros.length > 0 && (
              <div className="mb-5">
                <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Professionals (")}{matchedPros.length})</h3>
                <div className="space-y-2">
                  {matchedPros.map((pro) => (
                    <Card key={pro.id} onClick={() => navigate({ name: 'professional', id: pro.id })} className="flex items-center gap-3 p-3.5">
                      <Avatar src={pro.avatar_url} name={pro.name} className="h-11 w-11 rounded-xl text-xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-gray-900">{pro.name}</p>
                        <div className="flex items-center gap-1">
                          <Stars rating={pro.rating} size={11} />
                          <span className="text-xs text-gray-600">{pro.rating} · {pro.completed_jobs} {t("jobs")}</span>
                        </div>
                      </div>
                      <Badge tone={pro.status === 'available' ? 'success' : 'warning'}>
                        {pro.status === 'available' ? t("Available") : 'Busy'}
                      </Badge>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* No results */}
            {matchedCats.length === 0 && matchedServices.length === 0 && matchedPros.length === 0 && (
              <EmptyState
                icon={<Icons.SearchX size={28} />}
                title={t('No results for "{query}"', { query })}
                subtitle="Try a different search term or browse categories."
                action="Browse categories"
                onAction={clearSearch}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};
