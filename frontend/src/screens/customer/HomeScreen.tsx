import { useTranslation } from '@/i18n/language';
import { useEffect, useState } from "react";
import { CalendarDays, ChevronRight, Headphones } from "lucide-react";
import { useApp } from "@/context/app-context";
import { api } from "@/services/api";
import { fetchCurrentLocation } from "@/services/location";
import { HomeHero } from "./HomeHero";
import { formatRelativeDay } from "@/utils/format";
import type { Booking } from "@/types";
import { HomeCatalog } from "./HomeCatalog";

function BookingRow({ booking }: { booking: Booking }) {
  const { t, language } = useTranslation();
  const { navigate } = useApp();
  const active = booking.status !== "completed" && booking.status !== "cancelled";
  return (
    <button
      onClick={() => navigate({ name: "tracking", bookingId: booking.id })}
      className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:brightness-95 sm:p-4 lg:p-3 ${active
        ? "bg-emerald-900 text-white"
        : "border border-gray-200 dark:border-gray-700"}`}
    >
      <CalendarDays className="shrink-0" size={19} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 wrap-anywhere text-sm font-bold">{t(booking.service_name)}</span>
        <span className={`block text-xs ${active ? "text-emerald-100" : "text-gray-500 dark:text-gray-400"}`}>
          {[formatRelativeDay(booking.scheduled_date, language), booking.scheduled_time, booking.professional_name].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="max-w-[5.5rem] shrink-0 text-right text-xs font-semibold capitalize">{t(booking.status.replace(/_/g, " "))}</span>
      <ChevronRight size={16} className="shrink-0" aria-hidden="true" />
    </button>
  );
}

export const HomeScreen = () => {
  const { t } = useTranslation();
  const { navigate, customer, setCustomer } = useApp();
  const [locating, setLocating] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.customer.bookings()
      .then(rows => { if (current) setBookings(rows || []); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt]);

  const active = bookings.find(b => b.status === "started" || b.status === "on_the_way")
    ?? bookings.filter(b => b.status === "assigned" || b.status === "confirmed")
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];
  const recent = bookings.filter(b => b.id !== active?.id).slice(0, 2);

  const handleLocationTap = async () => {
    if (customer?.location) {
      navigate({ name: "addresses" });
      return;
    }
    setLocating(true);
    try {
      const loc = await fetchCurrentLocation();
      if (customer?.phone) {
        await api.customer
          .updateProfile({ location: loc.address })
          .catch(() => {});
      }
      if (customer) setCustomer({ ...customer, location: loc.address });
      navigate({ name: "addresses", detected: loc.address });
    } catch {
      navigate({ name: "addresses" });
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white text-gray-950 lg:bg-[#f6f8f5] dark:bg-gray-950 dark:text-gray-100 [&_button]:cursor-pointer [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-emerald-500">
      <HomeHero locating={locating} onLocationClick={handleLocationTap} />
      <div className="mx-auto max-w-[1264px] space-y-5 px-4 pt-4 pb-24 sm:px-8 md:space-y-7 md:pt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(16.5rem,25%)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-5 lg:space-y-0 lg:px-6 xl:gap-6 xl:px-8">
        <section aria-label={t("Your bookings")} className="space-y-3 lg:col-start-2 lg:row-start-1 lg:rounded-[24px] lg:border lg:border-[#dfe8de] lg:bg-white lg:p-4 dark:lg:border-gray-800 dark:lg:bg-gray-900">
          <button className="flex min-h-11 w-full items-center gap-2 rounded-lg text-left text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
            onClick={() => navigate({ name: "bookings" })}>
            <CalendarDays size={18} aria-hidden="true" /> <span className="flex-1">{t("My bookings")}</span> <ChevronRight size={16} aria-hidden="true" />
          </button>
          {failed && (
            <div className="flex flex-wrap items-center gap-x-2">
              <p role="alert" className="text-sm">{t("Couldn’t load bookings.")}</p>
              <button className="min-h-11 rounded-lg px-3 text-sm font-semibold text-emerald-700 underline dark:text-emerald-300"
                onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>
                {t("Retry loading bookings")}
              </button>
            </div>
          )}
          {active && <BookingRow booking={active} />}
        </section>

        <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:space-y-7">
          <HomeCatalog />
        </div>

        <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-start-2">
          {recent.length > 0 && (
            <section className="space-y-3 lg:rounded-[24px] lg:border lg:border-[#dfe8de] lg:bg-white lg:p-4 dark:lg:border-gray-800 dark:lg:bg-gray-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">{t("Recent bookings")}</h2>
                <button className="min-h-9 rounded-lg text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300" onClick={() => navigate({ name: "bookings" })}>{t("See all")}</button>
              </div>
              {recent.map(booking => <BookingRow key={booking.id} booking={booking} />)}
            </section>
          )}
          <button className="flex min-h-11 w-full items-center gap-2 rounded-lg text-left text-sm font-semibold hover:underline lg:rounded-2xl lg:border lg:border-[#dfe8de] lg:bg-white lg:px-4 dark:lg:border-gray-800 dark:lg:bg-gray-900" onClick={() => navigate({ name: "help" })}>
            <Headphones size={18} aria-hidden="true" /> <span className="flex-1">{t("Help & support")}</span> <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
