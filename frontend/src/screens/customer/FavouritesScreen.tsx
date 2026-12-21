import { useTranslation } from '@/i18n/language';
import { useState } from 'react';
import * as Icons from 'lucide-react';
import { useApp } from '@/context/app-context';
import { useFavourites, useProfessional } from '@/hooks';
import { api } from '@/services/api';
import { TopBar } from '@/components/PhoneShell';
import { Card, Spinner, Button, Avatar } from '@/components/ui';
import { inr } from '@/utils/format';
import type { Professional } from '@/types';

export const FavouritesScreen = () => {
  const { t } = useTranslation();
  const { navigate } = useApp();
  const { favourites, loading, loadFailed, reload } = useFavourites(null);

  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const remove = async (professionalId: string) => {
    if (removing) return;
    setRemoving(professionalId);
    setRemoveError(null);
    try {
      await api.customer.removeFavourite(professionalId);
      reload();
    } catch {
      setRemoveError(professionalId);
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--ls-canvas)]">
      <TopBar title={t("Favourite Professionals")} />
      <div className="flex flex-1 flex-col overflow-y-auto no-scrollbar px-4 lg:px-6 py-4">
        {loading ? (
          <Spinner className="py-16" />
        ) : loadFailed ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div role="alert">
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{t("Could not load favourites")}</p>
              <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{t("Check your connection and try again.")}</p>
            </div>
            <Button className="mt-4 min-h-11" onClick={reload}>{t("Retry")}</Button>
          </div>
        ) : favourites.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-400">
              <Icons.Heart size={28} />
            </div>
            <p className="text-sm font-semibold text-gray-800">{t("No favourites yet")}</p>
            <p className="text-xs text-gray-500">{t("Tap the heart on a professional's profile to save them here.")}</p>
            <Button className="mt-4" onClick={() => navigate({ name: 'home' })}>{t("Explore professionals")}</Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {favourites.map((pro) => (
              <FavCard
                key={pro.id}
                pro={pro}
                onOpen={() => navigate({ name: 'professional', id: pro.id })}
                onRemove={() => remove(pro.id)}
                removeFailed={removeError === pro.id}
                removeDisabled={removing !== null}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const FavCard = ({ pro, onOpen, onRemove, removeFailed, removeDisabled }: {
  pro: Professional; onOpen: () => void; onRemove: () => void; removeFailed: boolean; removeDisabled: boolean;
}) => {
  const { t } = useTranslation();
  const { professional } = useProfessional(pro.id);
  const current = professional || pro;
  return (
    <Card className="flex items-center gap-3 p-3">
      <Avatar src={current.avatar_url} name={current.name} className="h-12 w-12 rounded-full text-sm" />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          aria-label={t("View {name}'s profile", { name: current.name })}
          onClick={onOpen}
          className="block min-h-11 w-full rounded-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
        >
          <span className="block wrap-anywhere text-sm font-bold text-gray-900">{current.name}</span>
          <span className="block wrap-anywhere text-xs text-[var(--ls-muted)]">{current.skills.join(', ')}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ls-muted)]">
            <span className="flex items-center gap-0.5"><Icons.Star size={11} className="fill-amber-400 text-amber-400" />{current.rating}</span>
            <span>· {t('{price} onwards', { price: inr(current.starting_price) })}</span>
            {current.service_area && <span className="truncate">· {current.service_area.split(',')[0]}</span>}
          </span>
        </button>
        {removeFailed && <p role="alert" className="mt-2 text-xs font-medium text-red-700 dark:text-red-300">{t("Could not remove this favourite. Try again.")}</p>}
      </div>
      <button type="button" aria-label={t("Remove {name} from favourites", { name: current.name })} disabled={removeDisabled} onClick={onRemove} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-500 disabled:opacity-50">
        <Icons.Heart size={16} className="fill-red-500" />
      </button>
    </Card>
  );
};