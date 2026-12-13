import * as Icons from "lucide-react";
import { ChevronRight, MapPin, Search } from "lucide-react";
import { useApp } from "@/context/app-context";
import { isNative } from "@/utils/native";

type Props = {
  locating: boolean;
  onLocationClick: () => void;
};

export function HomeHero({ locating, onLocationClick }: Props) {
  const { customer, navigate } = useApp();
  const name = customer?.name?.trim().split(/\s+/)[0] || "there";
  const location = customer?.location;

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
              aria-label="Notifications"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/75 text-emerald-700 shadow-sm backdrop-blur-md transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:hidden"
            >
              <Icons.Bell size={18} />
            </button>
          </div>

          <div className="mt-5 md:grid md:grid-cols-2 md:items-center md:gap-10">
            <div>
              <h1 className="max-w-xl text-[34px] font-extrabold leading-[1.08] tracking-[-0.04em] text-slate-950 sm:text-4xl md:text-5xl">
                Home care,
                <br className="sm:hidden" />{" "}
                <span className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 bg-clip-text text-transparent">
                  made effortless.
                </span>
              </h1>
              <p className="mt-2.5 max-w-lg text-sm leading-6 text-slate-600 md:mt-4 md:text-base md:leading-7">
                Trusted local professionals for repairs, cleaning, and
                everything your home needs.
              </p>
            </div>

            <div className="mt-4 md:mt-0">
              <button
                onClick={() => navigate({ name: "search" })}
                aria-label="Search home services"
                className="group flex w-full items-center gap-3 rounded-2xl border border-white bg-white p-2.5 pl-4 text-left shadow-[0_16px_38px_-22px_rgba(6,78,59,0.3)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_42px_-20px_rgba(6,78,59,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#d8eee1] active:scale-[0.99] md:p-3 md:pl-5"
              >
                <Search size={19} className="shrink-0 text-emerald-700" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">
                  Search home services
                </span>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-900/20 transition group-hover:translate-x-0.5 group-hover:shadow-lg">
                  <Icons.ArrowRight size={18} />
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
      <section data-theme="light" className={`${isNative ? "hidden" : "hidden lg:block"} relative isolate shrink-0 overflow-hidden border-b border-emerald-100 bg-[linear-gradient(135deg,#e7f7f0_0%,#f7fbf9_52%,#dff2e9_100%)] text-slate-950`}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-32 -top-48 h-[34rem] w-[34rem] rounded-full bg-emerald-300/25 blur-3xl" />
          <div className="absolute right-[22%] top-[-15rem] h-[32rem] w-[32rem] rounded-full bg-teal-200/30 blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.2),transparent_52%,rgba(16,185,129,0.05))]" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-500/20 to-transparent" />
        </div>
        <div className="relative grid w-full grid-cols-[minmax(0,1fr)_420px] items-center gap-12 px-[25px] py-9 xl:py-11">
          <div className="min-w-0">
            <button
              onClick={onLocationClick}
              disabled={locating}
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm shadow-emerald-900/5 backdrop-blur-md transition hover:border-emerald-200 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <Icons.MapPin size={14} className="shrink-0 text-emerald-700" />
              <span className="truncate">{locating ? 'Detecting location…' : location || 'Choose your location'}</span>
              <Icons.ChevronDown size={13} className="shrink-0 text-slate-400" />
            </button>

            <span className="mt-4 flex w-fit items-center gap-2 rounded-full border border-emerald-100 bg-white/65 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-800 shadow-sm shadow-emerald-900/5">
              <Icons.Sparkles size={13} className="text-emerald-600" /> Trusted home services
            </span>

            <h1 className="mt-4 max-w-2xl text-[42px] font-extrabold leading-[1.08] tracking-[-0.04em] text-slate-950 xl:text-[50px]">
              Home care,<br />
              <span className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 bg-clip-text text-transparent">made effortless.</span>
            </h1>

            <p className="mt-4 max-w-lg wrap-anywhere text-[15px] leading-7 text-slate-600">
              Welcome back, {name}. Book verified local professionals with transparent pricing and dependable support at every step.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => navigate({ name: "services" })}
                className="group flex h-12 items-center gap-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-6 text-sm font-bold text-white shadow-lg shadow-emerald-900/20 transition hover:-translate-y-0.5 hover:from-emerald-800 hover:to-teal-800 hover:shadow-xl hover:shadow-emerald-900/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
              >
                Book a service
                <Icons.ArrowRight size={17} className="transition group-hover:translate-x-0.5" />
              </button>
            </div>

            <div className="mt-8 flex items-center gap-7 border-t border-emerald-200/70 pt-5 text-xs text-slate-600">
              {[
                { icon: Icons.BadgeCheck, label: 'Verified professionals' },
                { icon: Icons.CreditCard, label: 'Upfront pricing' },
                { icon: Icons.ShieldCheck, label: 'Secure payments' },
              ].map((item) => (
                <span key={item.label} className="flex items-center gap-2 font-semibold">
                  <item.icon size={16} className="text-emerald-700" />
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative min-h-[300px] overflow-hidden rounded-[28px] bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-500 p-6 shadow-[0_28px_70px_-28px_rgba(0,0,0,0.75)] ring-1 ring-white/15">
            <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[42px] border-white/[0.1]" />
            <div className="absolute -bottom-28 -left-10 h-64 w-64 rounded-full bg-teal-300/25 blur-2xl" />
            <div className="relative flex h-full flex-col justify-between gap-4">
              <div className="flex items-start justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-50">
                    <Icons.ShieldCheck size={11} /> LuckySeva care
                  </span>
                  <p className="mt-2.5 text-xl font-bold leading-snug text-white">Your home,<br />in good hands.</p>
                </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white shadow-inner backdrop-blur-sm"><Icons.Sparkles size={20} /></span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { icon: Icons.Wrench, label: 'Repairs' },
                  { icon: Icons.Sparkles, label: 'Cleaning' },
                  { icon: Icons.Snowflake, label: 'AC care' },
                  { icon: Icons.PaintRoller, label: 'Painting' },
                ].map((item) => (
                  <span key={item.label} className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur-sm">
                    <item.icon size={15} className="shrink-0 text-white/90" />
                    <span className="truncate text-[11px] font-semibold text-white/90">{item.label}</span>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 backdrop-blur-sm">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700"><Icons.Home size={20} /></span>
                <span>
                  <span className="block text-xs font-bold text-white">One trusted place</span>
                  <span className="mt-0.5 block text-[11px] text-white/75">For everyday home services</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
