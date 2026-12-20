import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, SearchBar, Spinner } from '../components/ui';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useTranslation } from '../i18n/language';

export default {
  title: 'LuckySeva/Marketplace',
  tags: ['autodocs'],
  parameters: { docs: { description: { component:
    'Use one primary action per section. Select language and theme in the toolbar. Use a status while loading, an alert on failure and an empty state only after a successful request.'
  } } },
};

export function Foundations() {
  return <div className="flex flex-wrap gap-4">
    {['canvas', 'surface', 'text', 'muted', 'primary', 'on-primary', 'border', 'tint'].map(name => (
      <div key={name}>
        <div className="h-16 rounded-2xl border" style={{ background: 'var(--ls-' + name + ')' }} />
        <code>--ls-{name}</code>
      </div>
    ))}
  </div>;
}

export function Actions() {
  const { t } = useTranslation();
  return <div className="flex flex-wrap gap-3">
    <Button>{t('Confirm')}</Button>
    <Button variant="outline">{t('Keep')}</Button>
    <Button variant="danger">{t('Cancel')}</Button>
    <Button disabled>{t('Loading…')}</Button>
  </div>;
}

export function Discovery() {
  const [query, setQuery] = useState('');
  return <SearchBar value={query} onChange={setQuery} />;
}

export function Booking() {
  const { t } = useTranslation();
  return <Card className="space-y-3 p-5">
    <Badge tone="success">{t('Confirmed')}</Badge>
    <h2 className="text-xl font-bold">{t('Upcoming booking')}</h2>
    <Button>{t('View booking')}</Button>
  </Card>;
}

export function Feedback() {
  const { t } = useTranslation();
  return <>
    <Spinner />
    <ErrorState message={t('Could not load your bookings.')} />
    <EmptyState icon={<CalendarDays />} title={t('No bookings yet')} />
  </>;
}

export function Confirmation() {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  return <>
    <Button onClick={() => setOpen(true)}>{t('Confirm')}</Button>
    <ConfirmDialog open={open} title={t('Confirm')} onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} />
  </>;
}
