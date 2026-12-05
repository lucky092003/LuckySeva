import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '@/services/api';
import type { Booking } from '@/types';

export type BookingFilter = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function useBookingList(fetchBookings: () => Promise<Booking[]>) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const latestRequest = useRef(0);

  const reload = useCallback(() => {
    const request = ++latestRequest.current;
    setLoading(true);
    setLoadFailed(false);
    void fetchBookings()
      .then((rows) => {
        if (request === latestRequest.current) setBookings(rows);
      })
      .catch(() => {
        if (request !== latestRequest.current) return;
        setBookings([]);
        setLoadFailed(true);
      })
      .finally(() => {
        if (request === latestRequest.current) setLoading(false);
      });
  }, [fetchBookings]);

  useEffect(() => {
    reload();
    return () => { latestRequest.current += 1; };
  }, [reload]);
  return { bookings, loading, loadFailed, reload };
}

export const useBookings = (filter: BookingFilter, _customerPhone?: string) => {
  const fetchBookings = useCallback(async () => {
    const rows = await api.customer.bookings();
    const today = localToday();
    // Keep stale confirmed/assigned bookings out of Upcoming.
    const list = (rows || []).map((b) =>
      (b.status === 'confirmed' || b.status === 'assigned') && b.scheduled_date < today
        ? { ...b, status: 'completed' as Booking['status'] }
        : b,
    );
    if (filter === 'upcoming') {
      return list
        .filter((b) => b.status === 'confirmed' || b.status === 'assigned')
        .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
    }
    if (filter === 'ongoing') return list.filter((b) => b.status === 'on_the_way' || b.status === 'started');
    return list.filter((b) => b.status === filter);
  }, [filter]);
  return useBookingList(fetchBookings);
};

export const useProviderBookings = (_professionalId: string | null, status?: string) => {
  const fetchBookings = useCallback(async () => {
    const rows = (await api.provider.myBookings()) || [];
    return status ? rows.filter((b) => b.status === status) : rows;
  }, [status]);
  return useBookingList(fetchBookings);
};
