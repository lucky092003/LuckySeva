import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '@/services/api';
import type { Professional, Payout } from '@/types';

export function applyProviderProfileSnapshot(
  current: Professional | null,
  snapshot: Professional,
  availabilityChanged: boolean,
): Professional {
  if (availabilityChanged && current?.id === snapshot.id) {
    return { ...snapshot, accepting_jobs: current.accepting_jobs };
  }
  return snapshot;
}

export const useProfessionalWithFallback = (_providerId: string | null) => {
  const [professional, setProfessional] = useState<Professional | null>(null);
  const [loading, setLoading] = useState(true);
  const availabilityRevision = useRef(0);
  const load = useCallback(() => {
    const revisionAtRequest = availabilityRevision.current;
    setLoading(true);
    api.provider
      .me()
      .then(({ professional: snapshot }) => {
        const availabilityChanged = revisionAtRequest !== availabilityRevision.current;
        setProfessional((current) => applyProviderProfileSnapshot(current, snapshot, availabilityChanged));
      })
      .catch(() => setProfessional(null))
      .finally(() => setLoading(false));
  }, []);
  const confirmAvailability = useCallback((id: string, acceptingJobs: boolean) => {
    availabilityRevision.current += 1;
    setProfessional((current) => current?.id === id ? { ...current, accepting_jobs: acceptingJobs } : current);
  }, []);
  useEffect(load, [load]);
  return { professional, confirmAvailability, loading, reload: load };
};

export const usePayouts = (_professionalId: string | null, status?: string) => {
  const [data, setData] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState<{ available: number; onHold: number; settled: number } | null>(null);
  const load = useCallback(() => {
    setLoading(true);
    api.provider
      .earnings()
      .then((res) => {
        const list = status ? (res.payouts || []).filter((p) => p.status === status) : res.payouts || [];
        setData(list);
        setBalance({ available: res.available, onHold: res.on_hold, settled: res.settled });
      })
      .catch(() => {
        setData([]);
        setBalance(null);
      })
      .finally(() => setLoading(false));
  }, [status]);
  useEffect(load, [load]);
  return { payouts: data, balance, loading, reload: load };
};
