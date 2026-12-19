import { useTranslation } from '@/i18n/language';
import { ArrowRight, Bell, ChevronDown, ChevronRight, MapPin, Search } from "lucide-react";
import homePhoto from "@/assets/services/cleaning.jpg";
import { useApp } from "@/context/app-context";
import { isNative } from "@/utils/native";

type Props = {
  locating: boolean;
  onLocationClick: () => void;
};

function HomeSearchButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[52px] w-full max-w-sm items-center gap-3 rounded-xl border border-[#c5dacb] bg-white py-1.5 pl-4 pr-1.5 text-left text-sm font-semibold text-[#214735] shadow-sm transition-colors hover:border-emerald-600 hover:bg-emerald-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      <Search size={19} className="shrink-0 text-emerald-700" aria-hidden="true" />
      <span className="min-w-0 flex-1">{label}</span>
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-emerald-50 text-emerald-800 transition-colors group-hover:bg-emerald-100">
        <ArrowRight size={18} aria-hidden="true" />
      </span>
    </button>
  );
}

export function HomeHero({ locating, onLocationClick }: Props) {
  const { t } = useTranslation();
  const { customer, navigate } = useApp();
  const name = customer?.name?.trim().split(/\s+/)[0] || "there";
  const location = customer?.location;
  const openSearch = () => navigate({ name: "search" });
  const searchLabel = t("Search home services");

  return (
    <>
      <section data-theme="light" className={`${isNative ? "" : "lg:hidden"} relative isolate shrink-0 overflow-hidden bg-[linear-gradient(135deg,#d8eee1_0%,#eaf4ed_58%,#cfe7d8_100%)] px-5 pb-6 pt-4 text-slate-950 md:px-8 md:py-9`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute -right-24 -top-32 h-64 w-64 rounded-full bg-emerald-300/20 blur-3xl" />
          <div className="absolute -left-24 bottom-[-8rem] h-64 w-64 rounded-full bg-teal-200/20 blur-3xl" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-500/15 to-transparent" />
        </div>

        <div className="relative mx-auto w-full max-w-7xl">
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={onLocationClick}
              disabled={locating}
              className="flex min-w-0 items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3 py-2 text-left text-slate-700 shadow-sm shadow-emerald-900/5 backdrop-blur-md transition hover:border-emerald-200 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <MapPin size={14} />
              </span>
              <span className="min-w-0 max-w-[220px] truncate text-xs font-semibold text-slate-700 md:max-w-sm">
                {locating
                  ? "Finding your location…"
                  : customer?.location || "Choose your location"}
              </span>
              <ChevronRight size={14} className="shrink-0 text-slate-400" />
            </button>
            <button
              onClick={() => navigate({ name: "notifications" })}
              aria-label={t("Notifications")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/75 text-emerald-700 shadow-sm backdrop-blur-md transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:hidden"
            >
              <Bell size={18} />
            </button>
          </div>

          <div className="mt-5 md:grid md:grid-cols-2 md:items-center md:gap-10">
            <div>
              <h1 className="max-w-xl text-[34px] font-extrabold leading-[1.08] tracking-[-0.04em] text-slate-950 sm:text-4xl md:text-5xl">
                {t("Home care,")}
                <br className="sm:hidden" />{" "}
                <span className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 bg-clip-text text-transparent">
                  {t("made effortless.")}
                </span>
              </h1>
              <p className="mt-2.5 max-w-lg text-sm leading-6 text-slate-600 md:mt-4 md:text-base md:leading-7">
                {t("Trusted local professionals for repairs, cleaning, and everything your home needs.")}
              </p>
            </div>

            <div className="mt-4 md:mt-0">
              <HomeSearchButton label={searchLabel} onClick={openSearch} />
            </div>
          </div>
        </div>
      </section>
      {!isNative && (
        <section data-theme="light" className="hidden px-6 pt-6 text-slate-950 lg:block xl:px-8">
          <div className="mx-auto grid max-w-[1200px] overflow-hidden rounded-[30px] border border-[#dae7dc] bg-[#eaf3e9] lg:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)]">
            <div className="min-w-0 px-7 py-7 xl:px-10 xl:py-9">
              <button
                onClick={onLocationClick}
                disabled={locating}
                className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#cfe1d2] bg-white px-3.5 py-2 text-sm font-semibold text-[#254c39] transition hover:border-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-70"
              >
                <MapPin size={15} className="shrink-0 text-emerald-700" aria-hidden="true" />
                <span className="truncate">{locating ? "Detecting location…" : location || "Choose your location"}</span>
                <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
              </button>
              <p className="mt-5 max-w-full text-base font-semibold break-words text-[#37614a]">{t("Welcome back,")} {name}</p>
              <h1 className="mt-1 max-w-[15ch] font-customer-display text-[clamp(3rem,4.3vw,4.5rem)] leading-[0.96] tracking-[-0.035em] text-[#153e2e]">
                {t("What can we help you with?")}
              </h1>
              <div className="mt-6">
                <HomeSearchButton label={searchLabel} onClick={openSearch} />
                <button
                  type="button"
                  onClick={() => navigate({ name: "services" })}
                  className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-bold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  {t("Book a service")} <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div aria-hidden="true" className="relative m-3 min-h-[270px] overflow-hidden rounded-[22px] bg-[#284c3f]">
              <img src={homePhoto} alt="" className="absolute inset-0 h-full w-full object-cover object-[center_44%]" />
            </div>
          </div>
        </section>
      )}
    </>
  );
}
