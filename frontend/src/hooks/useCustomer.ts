import { useEffect, useState, useCallback, useRef } from 'react';
import { useApp } from '@/context/app-context';
import { api, getApiToken } from '@/services/api';
import type { Notification, Professional, Refund, SupportTicket } from '@/types';

const COORDS_KEY = 'luckyseva.coords';

export type Coords = { latitude: number; longitude: number };

export const unreadNotificationKey = (notifications: Pick<Notification, 'id' | 'read'>[]) => {
  const ids = notifications.filter((notification) => !notification.read).map((notification) => notification.id).sort();
  return ids.length > 0 ? JSON.stringify(ids) : '';
};

export const hasCurrentMarkAllFailure = (
  failedUnreadKey: string | null,
  notifications: Pick<Notification, 'id' | 'read'>[],
) => {
  const currentUnreadKey = unreadNotificationKey(notifications);
  return currentUnreadKey !== '' && failedUnreadKey === currentUnreadKey;
};

function readCachedCoords(): Coords | null {
  try {
    const raw = localStorage.getItem(COORDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Coords;
    if (typeof parsed?.latitude === 'number' && typeof parsed?.longitude === 'number') return parsed;
    return null;
  } catch {
    return null;
  }
}

export function cacheCoords(coords: Coords | null) {
  try {
    if (coords) localStorage.setItem(COORDS_KEY, JSON.stringify(coords));
    else localStorage.removeItem(COORDS_KEY);
  } catch {
    /* ignore */
  }
}

export const useCustomerCoords = () => {
  const [coords, setCoords] = useState<Coords | null>(readCachedCoords);

  useEffect(() => {
    if (coords) return;
    if (!getApiToken()) return;
    let active = true;
    api.customer
      .addresses()
      .then((list) => {
        if (!active) return;
        const hit =
          list.find((a) => a.is_default && a.latitude != null && a.longitude != null) ??
          list.find((a) => a.latitude != null && a.longitude != null);
        if (!hit) return;
        const next: Coords = { latitude: hit.latitude as number, longitude: hit.longitude as number };
        cacheCoords(next);
        setCoords(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [coords]);

  return coords;
};

export const useNotifications = (_customerPhone: string | null) => {
  // The JWT decides which bell is read, so the same hook serves both apps:
  // customers hit /customer/notifications, providers /provider/notifications.
  const { role } = useApp();
  const [data, setData] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [marking, setMarking] = useState(false);
  const [failedUnreadKey, setFailedUnreadKey] = useState<string | null>(null);
  const requestState = useRef({ latest: 0, foreground: false });

  // `silent` swaps the list in place without touching `loading`, so a
  // background refresh never turns an open bell or list into a spinner.
  const load = useCallback(
    (silent = false) => {
      const state = requestState.current;
      if (silent && state.foreground) return;
      const requestId = ++state.latest;
      if (!silent) {
        state.foreground = true;
        setLoading(true);
      }
      const request = role === 'provider' ? api.provider.notifications() : api.customer.notifications();
      request
        .then((d) => {
          if (requestId !== state.latest) return;
          setData(d);
          setLoadFailed(false);
        })
        .catch(() => {
          // Preserve the current view on a background polling failure.
          if (!silent && requestId === state.latest) setLoadFailed(true);
        })
        .finally(() => {
          if (!silent && requestId === state.latest) {
            state.foreground = false;
            setLoading(false);
          }
        });
    },
    [role],
  );

  useEffect(() => {
    const state = requestState.current;
    load();
    // A booking can land any second, and both apps used to learn about it only
    // on remount - the desktop bell in WebTopNav never remounted, so its badge
    // was frozen after the first load. Refresh on return to the tab plus a slow
    // visible-only tick, mirroring the Requests feed's safety net.
    const refresh = () => load(true);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refresh);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 60000);
    return () => {
      state.latest++;
      state.foreground = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refresh);
      clearInterval(timer);
    };
  }, [load]);

  const unread = data.filter((n) => !n.read).length;
  const unreadKey = unreadNotificationKey(data);
  const markAllRead = useCallback(async () => {
    if (unread === 0) return;
    setFailedUnreadKey(null);
    setMarking(true);
    try {
      if (role === 'provider') await api.provider.markAllNotificationsRead();
      else await api.customer.markAllNotificationsRead();
      load(true);
    } catch {
      setFailedUnreadKey(unreadKey);
    } finally {
      setMarking(false);
    }
  }, [unread, unreadKey, load, role]);
  return {
    notifications: data,
    unread,
    loading,
    loadFailed,
    marking,
    markAllFailed: hasCurrentMarkAllFailure(failedUnreadKey, data),
    markAllRead,
    reload: load,
  };
};

export const useUnreadNotifications = (customerPhone: string | null) => {
  const { unread, loading, reload } = useNotifications(customerPhone);
  return { unread, loading, reload };
};

export const useFavourites = (_customerPhone: string | null) => {
  const [result, setResult] = useState<Professional[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setLoading(true);
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    api.customer.favourites()
      .then((favourites) => { if (active) setResult(favourites); })
      .catch(() => { if (active) setResult(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return { favourites: result ?? [], loading, loadFailed: !loading && result === null, reload };
};

export const useIsFavourite = (_customerPhone: string | null, professionalId: string | null) => {
  const [isFav, setIsFav] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (!professionalId) {
      setIsFav(false);
      setLoaded(true);
      return;
    }
    api.customer
      .favourites()
      .then((list) => setIsFav(!!list.find((p) => p.id === professionalId)))
      .catch(() => setIsFav(false))
      .finally(() => setLoaded(true));
  }, [professionalId]);
  return { isFav, loaded };
};

export async function toggleFavourite(_customerPhone: string | null, professionalId: string) {
  try {
    await api.customer.addFavourite(professionalId);
    return true;
  } catch {
    await api.customer.removeFavourite(professionalId);
    return false;
  }
}

export const useSupportTickets = (customerPhone: string | null) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    customerPhone: string;
    attempt: number;
    tickets: SupportTicket[] | null;
  } | null>(null);

  useEffect(() => {
    if (!customerPhone) return;
    let active = true;
    api.customer.tickets()
      .then((tickets) => {
        if (active) setResult({ customerPhone, attempt, tickets });
      })
      .catch(() => {
        if (active) setResult({ customerPhone, attempt, tickets: null });
      });
    return () => { active = false; };
  }, [customerPhone, attempt]);

  const current = result?.customerPhone === customerPhone && result.attempt === attempt ? result : null;
  return {
    tickets: current?.tickets ?? [],
    loading: Boolean(customerPhone) && current === null,
    loadFailed: current !== null && current.tickets === null,
    reload: () => setAttempt((value) => value + 1),
  };
};

export const useRefunds = () => {
  const [data, setData] = useState<Refund[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    setLoadFailed(false);
    api.customer
      .refunds()
      .then((d) => setData(d))
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);
  return { refunds: data, loading, loadFailed, reload: load };
};
