import { useTranslation } from '@/i18n/language';
import { useState, useEffect, useLayoutEffect, useRef, useId } from 'react';
import * as Icons from 'lucide-react';
import { useApp } from '@/context/app-context';
import { api } from '@/services/api';
import { TopBar } from '@/components/PhoneShell';
import { Card, Button, Spinner } from '@/components/ui';
import { ReviewRating } from './ReviewRating';
import type { Booking } from '@/types';

export const ReviewScreen = ({ bookingId }: { bookingId: string }) => {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const commentId = useId();

  useEffect(() => {
    let active = true;
    api.customer
      .booking(bookingId)
      .then((data) => {
        if (!active) return;
        setBooking(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setBooking(null);
        setLoading(false);
      });
    return () => { active = false; };
  }, [bookingId, attempt]);

  const submit = async () => {
    if (!booking) return;
    setSubmitting(true);
    setError('');
    try {
      await api.customer.addReview({
        booking_id: booking.id,
        professional_id: booking.professional_id || '',
        rating,
        comment,
      });
      if (!mounted.current) return;
      setSubmitting(false);
      navigate({ name: 'bookings' });
    } catch (error) {
      if (!mounted.current) return;
      setError(error instanceof Error ? error.message : 'Could not submit your review. Please try again.');
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex flex-1 flex-col"><TopBar title={t("Review")} /><Spinner className="py-20" /></div>;
  if (!booking) return (
    <div className="flex flex-1 flex-col">
      <TopBar title={t("Review")} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert">Could not load your booking for review.</p>
        <Button onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>{t("Retry")}</Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <TopBar title={t("Rate Your Experience")} />
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar px-5 lg:px-6 py-6">
        <div className="flex flex-col items-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
            <Icons.Heart size={28} className="text-emerald-500" />
          </div>
          <p className="mt-3 text-base font-bold text-gray-900">{booking.service_name}</p>
          <p className="text-xs text-gray-500">by {booking.professional_name}</p>
        </div>

        <Card className="mt-6 px-3 py-5 sm:p-5">
          <ReviewRating rating={rating} onChange={setRating} />
        </Card>

        <div className="mt-4">
          <label htmlFor={commentId} className="mb-2 block text-sm font-bold text-gray-900">{t("Write a review")}</label>
          <textarea
            id={commentId}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={5}
            placeholder={t("Tell others about your experience...")}
            className="w-full rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {['Punctual', 'Professional', 'Good quality', 'Friendly', 'Value for money', 'Clean work'].map((tag) => (
            <button
              key={tag}
              onClick={() => setComment((c) => (c ? c + ', ' : '') + tag)}
              className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm hover:bg-emerald-50 hover:text-emerald-600"
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <div className="shrink-0 border-t border-gray-100 bg-white p-3 lg:px-6">
        <Button onClick={submit} disabled={submitting} className="w-full">
          {submitting ? 'Submitting...' : 'Submit Review'}
        </Button>
        {error && <p role="alert" className="mt-2 text-center text-sm text-red-700 dark:text-red-300">{error}</p>}
      </div>
    </div>
  );
};
