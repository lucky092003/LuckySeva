import { useTranslation } from '@/i18n/language';
import * as Icons from 'lucide-react';
import { useState, useEffect, type ReactNode } from 'react';
import { api, ApiError } from '@/services/api';
import { fetchCurrentLocation } from '@/services/location';
import { saveCustomerAddress } from '@/services/savedAddress';
import {
  EMPTY_ADDRESS,
  applyDetails,
  isAddressValid,
  missingAddressFields,
  splitAddress,
  validateAddress,
  type AddressParts,
} from '@/services/address';
import { TopBar } from '@/components/PhoneShell';
import { AddressForm } from '@/components/AddressForm';
import { Card, Button, Spinner } from '@/components/ui';
import { cacheCoords } from '@/hooks';
import type { AddressRow } from '@/types';
import { SavedAddressActions, type AddressAction } from './SavedAddressActions';

const LABEL_SUGGESTIONS = ['Home', 'Work', 'Other'];

type AddressListStatus = 'loading' | 'failed' | 'loaded';

export function SavedAddressList({
  status, hasAddresses, onRetry, children,
}: {
  status: AddressListStatus;
  hasAddresses: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (status === 'loading') return <Spinner className="py-16" />;
  if (status === 'failed') {
    return (
      <div className="space-y-3 px-4 py-10 text-center">
        <p role="alert" className="text-sm font-semibold text-gray-800 dark:text-gray-100">
          {t("Could not load your saved addresses.")}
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
  }
  if (hasAddresses) return <>{children}</>;
  return (
    <div className="mt-6 text-center">
      <Icons.MapPin className="mx-auto text-gray-300" size={36} aria-hidden="true" />
      <p className="mt-2 text-sm font-semibold text-gray-700">{t("No saved addresses yet")}</p>
      <p className="mt-0.5 text-xs text-gray-500">{t("Add one to book services faster.")}</p>
    </div>
  );
}

export const AddressesScreen = ({ detected }: { detected?: string }) => {
  const { t } = useTranslation();
  const [addresses, setAddresses] = useState<AddressRow[]>([]);
  const [listStatus, setListStatus] = useState<AddressListStatus>('loading');
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [addr, setAddr] = useState<AddressParts>(EMPTY_ADDRESS);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [addressActionPending, setAddressActionPending] = useState(false);
  const [addressActionFailure, setAddressActionFailure] = useState<{ id: string; action: AddressAction }>();

  const addrErrors = validateAddress(addr);
  const addrValid = isAddressValid(addr);
  const canSave = Boolean(label.trim()) && addrValid;

  const resetForm = () => {
    setLabel('');
    setAddr(EMPTY_ADDRESS);
    setCoords(null);
    setLocError('');
    setShowErrors(false);
    setSaveError('');
  };

  const openForm = () => {
    resetForm();
    setAdding(true);
  };

  useEffect(() => {
    if (!detected) return;
    setAddr((prev) => {
      const parts = splitAddress(detected);
      return {
        houseNo: prev.houseNo || parts.houseNo,
        area: prev.area || parts.area,
        city: prev.city || parts.city,
        state: prev.state || parts.state,
        pincode: prev.pincode || parts.pincode,
      };
    });
    setAdding(true);
    setLocError('');
  }, [detected]);

  const detectLocation = async () => {
    setLocating(true);
    setLocError('');
    try {
      const loc = await fetchCurrentLocation();
      const parts = applyDetails(loc.details);
      setAddr((prev) => ({
        houseNo: parts.houseNo || prev.houseNo,
        area: parts.area || prev.area,
        city: parts.city || prev.city,
        state: parts.state || prev.state,
        pincode: parts.pincode || prev.pincode,
      }));
      setCoords({ latitude: loc.latitude, longitude: loc.longitude });
    } catch (e) {
      setLocError(e instanceof Error ? e.message : 'Could not fetch your location.');
    } finally {
      setLocating(false);
    }
  };

  const load = () => {
    setListStatus('loading');
    return api.customer
      .addresses()
      .then((data) => {
        const list = data || [];
        setAddresses(list);
        setListStatus('loaded');
        const hit =
          list.find((a) => a.is_default && a.latitude != null && a.longitude != null) ??
          list.find((a) => a.latitude != null && a.longitude != null);
        if (hit) cacheCoords({ latitude: hit.latitude as number, longitude: hit.longitude as number });
      })
      .catch(() => {
        setAddresses([]);
        setListStatus('failed');
      });
  };

  useEffect(() => { void load(); }, []);

  const add = async () => {
    if (saving || locating) return;
    if (!canSave) {
      setShowErrors(true);
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      const savedCoords = await saveCustomerAddress(label, addr, coords);
      if (savedCoords) cacheCoords(savedCoords);
      resetForm();
      setAdding(false);
      load();
    } catch {
      setSaveError('Could not save your address. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const changeAddress = async (id: string, action: AddressAction) => {
    if (addressActionPending) return;
    setAddressActionFailure(undefined);
    setAddressActionPending(true);
    try {
      if (action === 'remove') {
        await api.customer.deleteAddress(id).catch((error: unknown) => {
          // A previous attempt may have removed the address before its response was lost.
          if (!(error instanceof ApiError && error.status === 404)) throw error;
        });
      } else {
        await api.customer.updateAddress(id, { is_default: true });
      }
      await load();
    } catch {
      setAddressActionFailure({ id, action });
    } finally {
      setAddressActionPending(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <TopBar title={t("Saved Addresses")} />
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar px-5 lg:px-6 py-4">
        {!adding && (
          <button
            type="button"
            onClick={openForm}
            className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-gray-300 bg-white p-4 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Icons.Plus size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900">{t("Add New Address")}</p>
              <p className="text-xs text-[var(--ls-muted)]">{t("House No, Area, Locality, City, State, Pincode")}</p>
            </div>
          </button>
        )}

        {adding && (
          <Card className="mb-4 border-emerald-200 p-4">
            <fieldset disabled={saving} className="min-w-0 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">{t("Add New Address")}</h3>
                <p className="mt-0.5 text-xs text-[var(--ls-muted)]">
                  {t("Saved addresses can be picked later while booking.")}
                </p>
              </div>

              <div>
                <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">{t("Label")}</span>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  aria-label={t("Label")}
                  placeholder={t("Home, Work, Other")}
                  className={`w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 ${
                    showErrors && !label.trim()
                      ? 'border-red-300 bg-red-50/40 focus:border-red-400 focus:ring-red-100'
                      : 'border-gray-200 focus:border-emerald-500 focus:ring-emerald-100'
                  }`}
                />
                <div className="mt-2 flex gap-1.5">
                  {LABEL_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setLabel(s)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                        label.trim().toLowerCase() === s.toLowerCase()
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {showErrors && !label.trim() && (
                  <p className="mt-1 text-[11px] font-medium text-red-500">{t("Give this address a label")}</p>
                )}
              </div>

              <AddressForm
                value={addr}
                onChange={setAddr}
                onFieldChange={() => setCoords(null)}
                errors={addrErrors}
                showErrors={showErrors}
                onLocate={detectLocation}
                locating={locating}
                locateError={locError}
              />

              {showErrors && !addrValid && (
                <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-[11px] font-medium text-amber-700">
                  {t("Please complete:")} {missingAddressFields(addrErrors).join(', ')}
                </p>
              )}

              {saveError && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
                  {saveError}
                </p>
              )}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    resetForm();
                    setAdding(false);
                  }}
                  className="flex-1 py-2.5 text-xs"
                >
                  {t("Cancel")}
                </Button>
                <Button onClick={add} disabled={saving || locating} className="flex-1 py-2.5 text-xs">
                  {saving ? 'Saving...' : 'Save Address'}
                </Button>
              </div>
            </fieldset>
          </Card>
        )}

        <SavedAddressList status={listStatus} hasAddresses={addresses.length > 0} onRetry={load}>
          <div className="mt-4 space-y-3">
            {addresses.map((addrRow) => (
              <Card
                key={addrRow.id}
                className={`p-4 transition-colors ${addrRow.is_default ? 'border-emerald-200 bg-emerald-50/40' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      addrRow.is_default ? 'bg-[var(--ls-primary)] text-[var(--ls-on-primary)]' : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    {addrRow.label.toLowerCase().includes('work') ? (
                      <Icons.Building2 size={20} />
                    ) : addrRow.label.toLowerCase().includes('home') ? (
                      <Icons.Home size={20} />
                    ) : (
                      <Icons.MapPin size={20} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-bold text-gray-900">{addrRow.label}</p>
                      {addrRow.is_default && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                          {t("Default")}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-gray-600">{addrRow.full_address}</p>
                    <SavedAddressActions
                      address={addrRow}
                      pending={addressActionPending}
                      failure={addressActionFailure?.id === addrRow.id ? addressActionFailure.action : undefined}
                      onAction={(action) => { void changeAddress(addrRow.id, action); }}
                    />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </SavedAddressList>
      </div>
    </div>
  );
};
