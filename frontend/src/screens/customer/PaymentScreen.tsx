import { useTranslation } from '@/i18n/language';
import { useEffect, useState } from 'react';
import * as Icons from 'lucide-react';
import { useApp } from '@/context/app-context';
import { api, ApiError } from '@/services/api';
import { TopBar } from '@/components/PhoneShell';
import { CheckoutPaymentMethods } from './CheckoutPaymentMethods';
import { Card, Button, Spinner } from '@/components/ui';
import { inr } from '@/utils/format';
import { initialCheckoutPaymentMethod } from '@/utils/checkoutPaymentMethod';
import type { Booking } from '@/types';

declare global {
  interface Window {
    Razorpay: {
      new (options: {
        key: string;
        amount: number;
        currency: string;
        name: string;
        description?: string;
        order_id: string;
        handler: (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
        prefill?: { name?: string; email?: string; contact?: string };
        theme?: { color?: string };
        modal?: { ondismiss?: () => void };
      }): { open: () => void };
    };
  }
}

export const PaymentScreen = ({ bookingId }: { bookingId: string }) => {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [method, setMethod] = useState('upi');
  const [paying, setPaying] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'retry' | 'pending' | 'refunded'; message: string } | null>(null);
  const paymentLocked = feedback?.kind === 'pending' || feedback?.kind === 'refunded';

  useEffect(() => {
    let active = true;
    api.customer
      .booking(bookingId)
      .then((data) => {
        if (!active) return;
        setBooking(data);
        let preference: string | null = null;
        try {
          preference = localStorage.getItem('luckyseva.paymentMethod');
        } catch { /* Browser storage may be unavailable. */ }
        setMethod(initialCheckoutPaymentMethod(data?.payment_method, preference));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Please check your connection and try again.');
        setBooking(null);
        setLoading(false);
      });
    return () => { active = false; };
  }, [bookingId, attempt]);

  const pay = async () => {
    if (!booking || paying || paymentLocked) return;
    setFeedback(null);
    setPaying(true);
    try {
      if (method === 'cash') {
        await api.customer.payBooking(bookingId, { payment_method: 'cash', payment_status: 'cash' });
        setPaying(false);
        navigate({ name: 'booking-success', bookingId });
        return;
      }
      // Online: create Razorpay order
      const order = await api.customer.createPaymentOrder(bookingId, method);
      if (!window.Razorpay) {
        throw new Error('Online checkout could not load. Please check your connection and try again.');
      }
      const options = {
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'LuckySeva',
        description: booking.service_name,
        order_id: order.order_id,
        handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          try {
            await api.customer.verifyPayment({
              booking_id: bookingId,
              order_id: response.razorpay_order_id,
              payment_id: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            setPaying(false);
            navigate({ name: 'booking-success', bookingId });
          } catch (e) {
            setPaying(false);
            if (e instanceof ApiError && e.code === 'payment_refunded') {
              setFeedback({ kind: 'refunded', message: e.message });
              return;
            }
            setFeedback({
              kind: 'pending',
              message: 'Check your booking status before trying another payment.',
            });
          }
        },
        prefill: booking.customer_name
          ? {
              name: booking.customer_name,
              contact: booking.customer_phone,
            }
          : undefined,
        theme: { color: '#10B981' },
        modal: { ondismiss: () => setPaying(false) },
      } as const;
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (e) {
      setPaying(false);
      setFeedback({ kind: 'retry', message: e instanceof Error ? e.message : 'Please check your connection and try again.' });
    }
  };

  if (loading) return <div className="flex flex-1 flex-col"><TopBar title={t("Payment")} /><Spinner className="py-20" /></div>;
  if (!booking) return (
    <div className="flex flex-1 flex-col">
      <TopBar title={t("Payment")} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <h2 className="font-bold">{t("Could not load payment details")}</h2>
        <p role="alert" className="text-sm">{loadError || 'Booking details are unavailable.'}</p>
        <Button onClick={() => { setLoading(true); setAttempt((n) => n + 1); }}>{t("Retry")}</Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <TopBar title={t("Payment")} />
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar px-5 lg:px-6 py-4">
        {/* Amount */}
        <div className="mb-4 flex flex-col items-center rounded-2xl bg-gradient-to-br from-emerald-700 to-teal-800 p-6 text-white">
          <p className="text-sm text-white/80">{t("Amount Payable")}</p>
          <p className="mt-1 text-3xl font-extrabold">{inr(booking.total_amount)}</p>
          <p className="mt-1 text-xs text-white/90">{booking.service_name}</p>
        </div>

        {/* Methods */}
        <h3 className="mb-2 text-sm font-bold text-gray-900">{t("Choose Payment Method")}</h3>
        <CheckoutPaymentMethods
          method={method}
          disabled={paying || paymentLocked}
          onSelect={(selection) => { setMethod(selection); setFeedback(null); }}
        />

        {/* Razorpay note */}
        {method !== 'cash' && (
          <Card className="mt-4 flex items-center gap-2 p-3">
            <Icons.ShieldCheck size={16} className="text-emerald-700" />
            <p className="text-xs text-gray-600">{t("Online payments are processed by Razorpay.")}</p>
          </Card>
        )}
      </div>

      <div className="shrink-0 border-t border-gray-100 bg-white p-3 lg:px-6">
        {feedback && (
          <div role={feedback.kind === 'pending' ? 'status' : 'alert'} className={`mb-3 rounded-xl p-3 text-sm ${feedback.kind === 'pending' ? 'bg-amber-50 text-amber-900' : 'bg-red-50 text-red-800'}`}>
            <p className="font-bold">
              {feedback.kind === 'pending' ? 'Payment confirmation pending' : feedback.kind === 'refunded' ? 'Refund status' : 'Could not complete checkout'}
            </p>
            <p className="mt-1">{feedback.message}</p>
          </div>
        )}
        {paymentLocked ? (
          <Button onClick={() => navigate({ name: 'bookings' })} className="w-full">{t("Check booking status")}</Button>
        ) : (
        <Button onClick={pay} disabled={paying} className="w-full">
          {paying ? (
            <span className="flex items-center gap-2"><Spinner className="p-0 [&>div]:h-4 [&>div]:w-4 [&>div]:border-white/30 [&>div]:border-t-white" /> {t("Processing...")}</span>
          ) : method === 'cash' ? (
            t('Confirm · Pay {amount} after service', { amount: inr(booking.total_amount) })
          ) : (
            t('Pay {amount}', { amount: inr(booking.total_amount) })
          )}
        </Button>
        )}
      </div>
    </div>
  );
};
