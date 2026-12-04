import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '@/services/api';
import type { Professional, Payout } from '@/types';

export const useProfessionalWithFallback = (_providerId: string | null) => {
  const [professional, setProfessional] = useState<Professional | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    setLoading(true);
    api.provider
      .me()
      .then((res) => setProfessional(res.professional))
      .catch(() => setProfessional(null))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);
  return { professional, loading, reload: load };
};

export const usePayouts = (_professionalId: string | null, status?: string) => {
  const [data, setData] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState<{ available: number; onHold: number; settled: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);
  const latest = useRef(0);
  const load = useCallback(() => {
    const request = ++latest.current;
    setLoading(true);
    api.provider.earnings()
      .then((res) => {
        if (request !== latest.current) return;
        setData(status ? res.payouts.filter(p => p.status === status) : res.payouts);
        setBalance({ available: res.available, onHold: res.on_hold, settled: res.settled });
        setUpdated(new Date());
        setFailed(false);
      })
      .catch(() => { if (request === latest.current) setFailed(true); })
      .finally(() => { if (request === latest.current) setLoading(false); });
  }, [status]);
  useEffect(() => {
    setBalance(null);
    setData([]);
    setUpdated(null);
    setFailed(false);
    if (_professionalId) load();
    return () => { latest.current++; };
  }, [load, _professionalId]);
  return { payouts: data, balance, loading, failed, updated, reload: load };
};
