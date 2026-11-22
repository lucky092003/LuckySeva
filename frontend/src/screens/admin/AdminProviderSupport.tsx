import { useEffect, useState } from 'react';
import { Headphones } from 'lucide-react';
import { Button, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/services/api';
import type { OpenProviderSupportTicket } from '@/types';
import { formatDate } from '@/utils/format';

export const AdminProviderSupport = () => {
  const [tickets, setTickets] = useState<OpenProviderSupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [replyError, setReplyError] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api.admin.providerSupportTickets()
      .then((rows) => { if (active) setTickets(rows); })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Could not load support requests.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);

  const refresh = () => {
    setLoadError('');
    setLoading(true);
    setRevision((previous) => previous + 1);
  };

  const sendReply = async (id: string) => {
    if (!draft.trim() || saving || loading) return;
    setSaving(true);
    setReplyError('');
    try {
      await api.admin.replyToProviderSupportTicket(id, draft.trim());
      setSelected(null);
      setDraft('');
      refresh();
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Could not send the reply.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="shrink-0 border-b px-6 py-4"
        style={{ backgroundColor: 'var(--admin-surface)', color: 'var(--admin-text)', borderColor: 'var(--admin-border)' }}>
        <h1 className="text-xl font-extrabold">Partner support</h1>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6" style={{ color: 'var(--admin-text)' }}>
        <Button variant="outline" onClick={refresh} disabled={loading || saving}>Refresh</Button>
        {loadError && <p role="alert" className="text-sm text-red-600">{loadError}</p>}
        {loading ? <Spinner className="py-12" /> : !loadError && tickets.length === 0 && (
          <EmptyState icon={<Headphones size={24} />} title="No open requests" />
        )}
        {!loading && tickets.map((ticket) => (
          <article key={ticket.id} className="space-y-3 rounded-xl border p-4"
            style={{ backgroundColor: 'var(--admin-surface)', borderColor: 'var(--admin-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{ticket.professionals?.name || 'Partner'}</p>
              <time dateTime={ticket.created_at} className="text-xs" style={{ color: 'var(--admin-text-muted)' }}>
                {formatDate(ticket.created_at)}
              </time>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm">{ticket.message}</p>
            {selected === ticket.id ? (
              <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void sendReply(ticket.id); }}>
                <label className="block text-sm font-semibold" htmlFor="partner-support-reply">Reply</label>
                <textarea id="partner-support-reply" rows={3} maxLength={2000} value={draft} disabled={saving}
                  onChange={(event) => setDraft(event.target.value)}
                  className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--admin-border)' }} />
                {replyError && <p role="alert" className="text-sm text-red-600">{replyError}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={saving || !draft.trim()}>{saving ? 'Sending…' : 'Send reply'}</Button>
                  <Button type="button" variant="outline" disabled={saving} onClick={() => setSelected(null)}>Cancel</Button>
                </div>
              </form>
            ) : (
              <Button variant="outline" disabled={saving || selected !== null}
                onClick={() => { setDraft(''); setReplyError(''); setSelected(ticket.id); }}>Reply</Button>
            )}
          </article>
        ))}
      </div>
    </>
  );
};
