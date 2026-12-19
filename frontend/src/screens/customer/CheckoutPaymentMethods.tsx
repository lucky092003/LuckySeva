import { useTranslation } from '@/i18n/language';
import * as Icons from 'lucide-react';

const METHODS = [
  { key: 'upi', label: 'UPI', desc: 'GPay, PhonePe, Paytm', icon: 'Smartphone' },
  { key: 'card', label: 'Card', desc: 'Credit / Debit card', icon: 'CreditCard' },
  { key: 'netbanking', label: 'Net Banking', desc: 'All major banks', icon: 'Building2' },
  { key: 'cash', label: 'Cash', desc: 'Pay after service', icon: 'Wallet' },
] as const;

export function CheckoutPaymentMethods({
  method,
  disabled,
  onSelect,
}: {
  method: string;
  disabled: boolean;
  onSelect: (method: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t("Payment method")} className="space-y-2.5">
      {METHODS.map((m) => {
        const Icon = (Icons as unknown as Record<string, React.ComponentType<{ size?: number; 'aria-hidden'?: string }>>)[m.icon];
        const selected = method === m.key;
        return (
          <button
            key={m.key}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onSelect(m.key)}
            className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all ${selected ? 'border-emerald-600 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950' : 'border-gray-100 bg-white'}`}
          >
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${selected ? 'bg-emerald-700 text-white' : 'bg-gray-100 text-gray-500 dark:text-gray-400'}`}>
              <Icon size={20} aria-hidden="true" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-bold text-gray-900">{m.label}</p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">{m.desc}</p>
            </div>
            <div className={`h-5 w-5 rounded-full border-2 ${selected ? 'border-emerald-700 bg-emerald-700' : 'border-gray-300'}`}>
              {selected && <Icons.Check aria-hidden="true" size={12} className="m-auto text-white" />}
            </div>
          </button>
        );
      })}
    </div>
  );
}
