import { useTranslation } from '@/i18n/language';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '@/services/api';
import { selectPublicService } from '@/services/publicBookingEvents';
import { useApp, type PublicSelection } from '@/context/app-context';
import { inr } from '@/utils/format';
import type { Service } from '@/types';

export function PublicAvailability({ category }: { category: string }) {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState('');
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [selection, setSelection] = useState<PublicSelection | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selected = services.find((item) => item.id === serviceId);

  useEffect(() => {
    let current = true;
    setLoadFailed(false);
    api.catalog.services(category || undefined)
      .then((rows) => { if (current) setServices(rows); })
      .catch(() => { if (current) setLoadFailed(true); });
    return () => { current = false; };
  }, [category, attempt]);

  async function check() {
    if (!selected || !/^[1-9]\d{5}$/.test(pin)) return;
    setBusy(true);
    setMessage('');
    setSelection(null);
    try {
      const params = new URLSearchParams({ countrycodes: 'in', postalcode: pin, format: 'json', limit: '1' });
      const response = await fetch('https://nominatim.openstreetmap.org/search?' + params);
      if (!response.ok) throw new Error();
      const [place] = await response.json();
      if (!place) { setMessage('PIN code not found. Check the six digits and try again.'); return; }
      const latitude = Number.parseFloat(place.lat);
      const longitude = Number.parseFloat(place.lon);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error();
      const detail = await api.catalog.service(serviceId, { latitude, longitude });
      if (typeof detail.covers_location !== 'boolean') throw new Error();
      if (detail.covers_location) {
        setSelection({ serviceId, pincode: pin, latitude, longitude });
        setMessage('A professional covers this PIN code area. Your full address is checked at booking.');
      } else {
        setMessage('No verified professional currently covers this service near the centre of that PIN code.');
      }
    } catch { setMessage('Availability could not be checked. Please try again.'); }
    finally { setBusy(false); }
  }

  const fieldStyle = 'mt-2 block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20 disabled:opacity-70';
  const actionStyle = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white transition hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-50';

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-8 lg:px-6 sm:py-8">
      <section aria-labelledby="public-availability-title" className="rounded-[26px] border border-[#dce7dd] bg-[#f6f9f5] p-5 sm:p-7">
        <h2 id="public-availability-title" className="font-customer-display text-3xl leading-none text-[#153e2e]">{t("Service availability")}</h2>
        <form className="mt-4 grid items-end gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(8.5rem,1fr)_auto]" onSubmit={e => { e.preventDefault(); void check(); }}>
          <label className="block min-w-0 text-sm font-semibold text-slate-800">{t("Service")}
            <select className={fieldStyle} disabled={busy} value={serviceId} onChange={e => {
              setServiceId(e.target.value); setMessage(''); setSelection(null);
              if (e.target.value) selectPublicService();
            }}>
              <option value="">{t("Choose a service")}</option>
              {services.map(s => <option key={s.id} value={s.id}>{t(s.name)}</option>)}
            </select>
          </label>
          <label className="block min-w-0 text-sm font-semibold text-slate-800">{t("PIN code")}
            <input className={fieldStyle} required pattern="[1-9][0-9]{5}" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pin} disabled={busy} onChange={e => {
              setPin(e.target.value.replace(/\D/g, '')); setSelection(null); setMessage('');
            }} />
          </label>
          <button className={actionStyle} disabled={!selected || busy}>
            {busy ? 'Checking…' : 'Check PIN code'}
          </button>
        </form>
        {loadFailed && <button type="button" className="mt-3 min-h-11 rounded-lg text-sm font-semibold text-emerald-800 underline" onClick={() => setAttempt(n => n + 1)}>{t("Could not load services. Retry")}</button>}
        {selected && <p className="mt-4 text-sm text-slate-700">{selected.description} · From {inr(selected.starting_price)}</p>}
        <p role="status" className={message ? 'mt-3 text-sm text-slate-700' : undefined}>{message}</p>
        {selection && <button type="button" className={actionStyle + ' mt-4'} onClick={() => navigate({ name: 'auth', selection })}>{t("Sign in to book")} {selected?.name} <ArrowRight size={16} aria-hidden="true" /></button>}
      </section>
    </div>
  );
}
