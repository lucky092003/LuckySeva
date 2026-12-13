import { useEffect, useState } from "react";
import { CalendarDays, ChevronRight, Headphones, Sparkles } from "lucide-react";
import { useApp } from "@/context/app-context";
import { api } from "@/services/api";
import { fetchCurrentLocation } from "@/services/location";
import { HomeHero } from "./HomeHero";
import { formatRelativeDay } from "@/utils/format";
import type { Booking } from "@/types";
import { HomeCatalog } from "./HomeCatalog";

function BookingRow({ booking }: { booking: Booking }) {
  const { navigate } = useApp();
  const active = booking.status !== "completed" && booking.status !== "cancelled";
  return (
    <button
      onClick={() => navigate({ name: "tracking", bookingId: booking.id })}
      className={`flex w-full items-center gap-3 rounded-2xl p-4 text-left transition hover:brightness-95 md:px-6 ${active
        ? "bg-emerald-900 text-white"
        : "border border-gray-200 dark:border-gray-700"}`}
    >
      <CalendarDays className="shrink-0" size={22} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold md:text-base">{booking.service_name}</span>
        <span className={`block text-xs md:text-sm ${active ? "text-emerald-100" : "text-gray-500 dark:text-gray-400"}`}>
          {[formatRelativeDay(booking.scheduled_date), booking.scheduled_time, booking.professional_name].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="text-xs font-semibold capitalize">{booking.status.replace(/_/g, " ")}</span>
      <ChevronRight size={16} className="shrink-0" />
    </button>
  );
}

export const HomeScreen = () => {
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
    <div className="flex-1 overflow-y-auto bg-white text-gray-950 dark:bg-gray-950 dark:text-gray-100 [&_button]:cursor-pointer [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-emerald-500">
      <HomeHero locating={locating} onLocationClick={handleLocationTap} />
      <div className="mx-auto max-w-7xl space-y-5 px-4 pt-4 pb-24 sm:px-8 md:space-y-7 md:pt-6">
        <div className="flex items-center justify-between gap-3">
          <button className="flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
            onClick={() => navigate({ name: "bookings" })}>
            <CalendarDays size={18} /> My bookings <ChevronRight size={16} />
          </button>
          <button aria-label="Open LuckySeva AI assistant" onClick={() => navigate({ name: "assistant" })}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">
            <Sparkles size={16} /> Ask AI
          </button>
        </div>
        {failed && (
          <button className="text-sm font-semibold underline" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>
            Couldn’t load bookings. Try again
          </button>
        )}
        {active && <BookingRow booking={active} />}
        <HomeCatalog />
        {recent.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold md:text-2xl">Recent bookings</h2>
              <button className="text-sm font-semibold text-emerald-700 dark:text-emerald-300" onClick={() => navigate({ name: "bookings" })}>See all</button>
            </div>
            {recent.map(booking => <BookingRow key={booking.id} booking={booking} />)}
          </section>
        )}
        <button className="flex items-center gap-2 text-sm font-semibold hover:underline" onClick={() => navigate({ name: "help" })}>
          <Headphones size={18} /> Help & support <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};
