import { useTranslation } from '@/i18n/language';
import { useEffect, useState } from "react";
import * as Icons from "lucide-react";
import { useApp } from "@/context/app-context";
import { Skeleton } from "@/components/Skeleton";
import { EmptyState } from "@/components/ui";
import additionalServices from "@/assets/additional-services.webp";
import toolsSprite from "@/assets/tools.webp";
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
const spriteSlugs = ["electrician", "plumber", "ac-repair", "cleaning", "carpenter", "painting", "appliance-repair", "beauty-salon"];
const additionalSlugs = [
  "pest-control", "physiotherapy", "packer-mover", "cctv-security",
  "laundry-dry-cleaning", "lawn-garden", "other",
];
const title = "text-lg font-bold tracking-tight md:text-2xl";
const link = "flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-[var(--ls-primary)] hover:underline";
const panel = "rounded-[1.5rem] border border-[var(--ls-border)] bg-[var(--ls-surface)] p-3 sm:p-5";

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
  if (!catalog) return <Skeleton count={8} />;
  const { categories, popular, professionals } = catalog;
  const firstInCategory = popular.filter((service, index) =>
    popular.findIndex(item => item.category_id === service.category_id) === index
  );
  const featured = [...firstInCategory, ...popular.filter(item => !firstInCategory.includes(item))].slice(0, 4);

  return (
    <>
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 lg:mb-4">
          <h2 className={title}>{t("What do you need?")}</h2>
          {categories.length > 8 && (
            <button aria-controls="home-categories" className={link} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? t("Show less") : t("View all")}
              <Icons.ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
            </button>
          )}
        </div>
        <div id="home-categories" className="grid grid-cols-3 min-[390px]:grid-cols-4 gap-2 lg:gap-2 xl:gap-3">
          {(expanded ? categories : categories.slice(0, 8)).map((category, index) => {
            const Icon = icons[category.icon] || Icons.Wrench;
            const extraIndex = additionalSlugs.indexOf(category.slug);
            const spriteIndex = extraIndex >= 0 ? extraIndex : spriteSlugs.indexOf(category.slug);
            const sprite = extraIndex >= 0 ? additionalServices : toolsSprite;
            return (
              <button key={category.id} onClick={() => navigate({ name: "category", slug: category.slug })}
                className="group flex min-w-0 flex-col items-center bg-[var(--ls-surface)] gap-1.5 rounded-xl border border-[var(--ls-border)] px-1 py-2 text-center text-xs leading-snug font-semibold wrap-anywhere transition-colors hover:border-[var(--ls-primary)] sm:gap-2 sm:px-2 sm:py-3 sm:text-sm">
                {spriteIndex >= 0 ? (
                  <span
                    aria-hidden="true"
                    className="block aspect-square w-full max-w-20 rounded-lg bg-white bg-no-repeat [background-size:400%_200%] sm:max-w-24"
                    style={{
                      backgroundImage: `url(${sprite})`,
                      backgroundPosition: `${(spriteIndex % 4) * 100 / 3}% ${spriteIndex >= 4 ? 100 : 0}%`,
                    }}
                  />
                ) : (
                  <span aria-hidden="true" className={`grid aspect-square w-full max-w-20 place-items-center rounded-lg sm:max-w-24 ${tones[index % tones.length]}`}>
                    <Icon size={22} strokeWidth={1.8} />
                  </span>
                )}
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
        {!featured.length && <EmptyState icon={<Icons.Wrench size={22} />} title={t("No featured services are available right now.")} />}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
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
                  <span className="text-xs text-gray-600 dark:text-gray-300">{t(service.estimated_duration)}</span>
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
                    {t(categories.find(c => c.slug === pro.category_slug)?.name || pro.category_slug)} · {pro.completed_jobs} {t("jobs")}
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
