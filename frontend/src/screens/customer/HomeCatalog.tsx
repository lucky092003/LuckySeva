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
const title = "text-lg font-bold tracking-tight md:text-2xl";
const link = "flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300";

export function HomeCatalog() {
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
      Couldn’t load services.
      <button className={link + " mx-auto"} onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button>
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
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className={title}>What do you need?</h2>
          {categories.length > 8 && (
            <button className={link} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show less" : "View all"}
              <Icons.ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-x-1 gap-y-4 lg:grid-cols-8 lg:gap-3">
          {(expanded ? categories : categories.slice(0, 8)).map((category, index) => {
            const Icon = icons[category.icon] || Icons.Wrench;
            return (
              <button key={category.id} onClick={() => navigate({ name: "category", slug: category.slug })}
                className="group flex min-w-0 flex-col items-center gap-2 rounded-xl text-center text-xs leading-tight font-medium wrap-anywhere sm:text-sm">
                <span className={`grid size-14 place-items-center rounded-2xl transition group-hover:scale-105 md:h-20 md:w-full dark:brightness-90 ${tones[index % tones.length]}`}>
                  <Icon size={26} strokeWidth={1.8} />
                </span>
                {category.name}
              </button>
            );
          })}
        </div>
        {!categories.length && <p className="text-sm">No categories available right now.</p>}
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className={title}>{popular.length ? "Popular services" : "Services"}</h2>
          <button className={link} onClick={() => navigate({ name: "services" })}>
            All services <Icons.ChevronRight size={16} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
          {featured.map(service => {
            const category = categories.find(item => item.id === service.category_id);
            const photo = category && serviceImage(category.slug);
            return (
              <button className="group flex min-w-0 flex-col gap-1 rounded-xl text-left" key={service.id}
                onClick={() => navigate({ name: "service", id: service.id })}>
                <span className="mb-2 grid aspect-[3/2] w-full place-items-center overflow-hidden rounded-2xl bg-emerald-50 text-emerald-800">
                  {photo ? <img className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" src={photo} alt="" />
                    : <Icons.Wrench size={32} />}
                </span>
                <span className="text-sm leading-snug font-semibold md:text-base">{service.name}</span>
                <span className="text-xs text-gray-600 md:text-sm dark:text-gray-300">{service.estimated_duration}</span>
                <span className="mt-auto text-sm font-bold text-emerald-700 md:text-base dark:text-emerald-300">From {inr(service.starting_price)}</span>
              </button>
            );
          })}
        </div>
      </section>
      {professionals.length > 0 && (
        <section>
          <h2 className={title}>Top-rated professionals</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {professionals.map(pro => (
              <button key={pro.id} onClick={() => navigate({ name: "professional", id: pro.id })}
                className="flex min-w-0 items-center gap-3 rounded-2xl border border-gray-200 p-4 text-left hover:border-emerald-500 dark:border-gray-700">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-50 font-bold text-emerald-800">{pro.name.charAt(0)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{pro.name}</span>
                  <span className="text-xs text-gray-600 dark:text-gray-300">
                    {categories.find(c => c.slug === pro.category_slug)?.name || pro.category_slug} · {pro.completed_jobs} jobs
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
