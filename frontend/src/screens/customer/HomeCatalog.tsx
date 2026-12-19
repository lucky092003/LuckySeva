import { useTranslation } from '@/i18n/language';
import { useEffect, useState } from "react";
import * as Icons from "lucide-react";
import { useApp } from "@/context/app-context";
import { Spinner } from "@/components/ui";
import { api } from "@/services/api";
import { serviceImage } from "@/utils/service-images";
import { inr } from "@/utils/format";

type Catalog = Awaited<ReturnType<typeof api.catalog.home>>;
const tones = [
  "bg-amber-50 text-amber-700", "bg-blue-50 text-blue-700",
  "bg-cyan-50 text-cyan-700", "bg-emerald-50 text-emerald-700",
  "bg-orange-50 text-orange-800", "bg-rose-50 text-rose-700",
  "bg-indigo-50 text-indigo-700", "bg-purple-50 text-purple-700",
];
const icons = Icons as unknown as Record<string, typeof Icons.Wrench>;
const title = "text-lg font-bold tracking-tight md:text-2xl lg:text-[1.65rem]";
const link = "flex min-h-10 items-center gap-1 rounded-lg text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300";
const panel = "lg:rounded-[24px] lg:border lg:border-[#dfe8de] lg:bg-white lg:p-5 xl:p-6 dark:lg:border-gray-800 dark:lg:bg-gray-900";

export function HomeCatalog() {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const [catalog, setCatalog] = useState<Catalog>();
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.catalog.home()
      .then(data => { if (current) setCatalog(data); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt]);

  if (failed) return (
    <div role="alert" className="py-6 text-center text-sm">
      {t("Couldn’t load services.")}
      <button className={link + " mx-auto"} onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>{t("Try again")}</button>
    </div>
  );
  if (!catalog) return <Spinner className="py-12" />;
  const { categories, popular, professionals } = catalog;
  const firstInCategory = popular.filter((service, index) =>
    popular.findIndex(item => item.category_id === service.category_id) === index
  );
  const featured = [...firstInCategory, ...popular.filter(item => !firstInCategory.includes(item))].slice(0, 4);

  return (
    <>
      <section className={panel}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 lg:mb-4">
          <h2 className={title}>{t("What do you need?")}</h2>
          {categories.length > 8 && (
            <button className={link} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show less" : "View all"}
              <Icons.ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-x-1 gap-y-4 lg:gap-2 xl:gap-3">
          {(expanded ? categories : categories.slice(0, 8)).map((category, index) => {
            const Icon = icons[category.icon] || Icons.Wrench;
            return (
              <button key={category.id} onClick={() => navigate({ name: "category", slug: category.slug })}
                className="group flex min-w-0 flex-col items-center gap-2 rounded-xl text-center text-xs leading-tight font-semibold wrap-anywhere sm:text-sm lg:min-h-[4.5rem] lg:flex-row lg:rounded-2xl lg:border lg:border-[#e8eee6] lg:px-2 lg:text-left lg:transition-colors lg:hover:border-emerald-300 dark:lg:border-gray-700 xl:px-3">
                <span className={`grid size-14 shrink-0 place-items-center rounded-2xl transition group-hover:scale-105 md:size-16 lg:size-9 lg:rounded-xl xl:size-11 dark:brightness-90 ${tones[index % tones.length]}`}>
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                </span>
                {t(category.name)}
              </button>
            );
          })}
        </div>
        {!categories.length && <p className="text-sm">{t("No categories available right now.")}</p>}
      </section>
      <section className={panel}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 lg:mb-4">
          <h2 className={title}>{popular.length ? t("Popular services") : t("Services")}</h2>
          <button className={link} onClick={() => navigate({ name: "services" })}>
            {t("All services")} <Icons.ChevronRight size={16} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          {featured.map(service => {
            const category = categories.find(item => item.id === service.category_id);
            const photo = category && serviceImage(category.slug);
            return (
              <button className="group flex min-w-0 flex-col gap-1 overflow-hidden rounded-xl text-left lg:rounded-2xl lg:border lg:border-[#e8eee6] lg:transition-colors lg:hover:border-emerald-300 dark:lg:border-gray-700" key={service.id}
                onClick={() => navigate({ name: "service", id: service.id })}>
                <span className="mb-2 grid aspect-[3/2] w-full place-items-center overflow-hidden rounded-2xl bg-emerald-50 text-emerald-800 lg:mb-0 lg:rounded-none">
                  {photo ? <img className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" src={photo} alt="" loading="lazy" decoding="async" />
                    : <Icons.Wrench size={32} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1 lg:p-3">
                  <span className="text-sm leading-snug font-semibold xl:text-[15px]">{t(service.name)}</span>
                  <span className="text-xs text-gray-600 dark:text-gray-300">{service.estimated_duration}</span>
                  <span className="mt-auto pt-1 text-sm font-bold text-emerald-700 dark:text-emerald-300">{t("From")} {inr(service.starting_price)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
      {professionals.length > 0 && (
        <section className={panel}>
          <h2 className={title}>{t("Top-rated professionals")}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {professionals.map(pro => (
              <button key={pro.id} onClick={() => navigate({ name: "professional", id: pro.id })}
                className="flex min-w-0 items-center gap-3 rounded-2xl border border-gray-200 p-4 text-left hover:border-emerald-500 dark:border-gray-700">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-50 font-bold text-emerald-800">{pro.name.charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{pro.name}</span>
                  <span className="text-xs text-gray-600 dark:text-gray-300">
                    {categories.find(c => c.slug === pro.category_slug)?.name || pro.category_slug} · {pro.completed_jobs} {t("jobs")}
                  </span>
                </span>
                <Icons.Star size={15} className="fill-amber-400 text-amber-400" />
                <span className="text-sm font-semibold">{pro.rating}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
