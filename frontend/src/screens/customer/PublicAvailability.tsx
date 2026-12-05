import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { selectPublicService } from '@/services/publicBookingEvents';
import { useApp, type PublicSelection } from '@/context/app-context';
import { inr } from '@/utils/format';
import type { Service } from '@/types';

export function PublicAvailability({ category }: { category: string }) {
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

  return <section aria-label="Service availability" className="mx-auto max-w-3xl space-y-3 p-5">
    <label className="block text-sm font-semibold">Service
      <select className="mt-1 block w-full rounded-xl border p-3" disabled={busy} value={serviceId} onChange={e => {
        setServiceId(e.target.value); setMessage(''); setSelection(null);
        if (e.target.value) selectPublicService();
      }}>
        <option value="">Choose a service</option>
        {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </label>
    {loadFailed && <button onClick={() => setAttempt(n => n + 1)}>Could not load services. Retry</button>}
    {selected && <p>{selected.description} · From {inr(selected.starting_price)}</p>}
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); void check(); }}>
      <label className="block text-sm font-semibold">PIN code
        <input className="mt-1 block rounded-xl border p-3" required pattern="[1-9][0-9]{5}" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={pin} disabled={busy} onChange={e => {
          setPin(e.target.value.replace(/\D/g, '')); setSelection(null); setMessage('');
        }} />
      </label>
      <button className="rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-50" disabled={!selected || busy}>
        {busy ? 'Checking…' : 'Check PIN code'}
      </button>
    </form>
    <p role="status">{message}</p>
    {selection && <button className="rounded-xl bg-emerald-700 px-4 py-3 font-bold text-white" onClick={() => navigate({ name: 'auth', selection })}>Sign in to book {selected?.name}</button>}
  </section>;
}
