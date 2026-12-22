'use client';

import type { CatalogSizeDTO } from '@tmt/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCatalogHistory, useCatalogSizes } from '@/services/catalog';
import { AddSizeForm } from './add-size-form';
import { historySentence } from './catalog-history-model';
import { SizeTable } from './size-table';

/** The lists every model uses (picture 14): the class sizes, with their history beside them. */
export function ManageListsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const query = useCatalogSizes();
  const inUse = (query.data ?? []).filter((s) => !s.retiredAt).length;
  const [added, setAdded] = useState(0);
  const onAdded = ({ size }: CatalogSizeDTO) => {
    notifySuccess(translateNow('{code} added.', { code: translateNow('Class {size}', { size }) }));
    setAdded((n) => n + 1);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t('Manage lists')}</DialogTitle>
          <DialogDescription>{t('All models in all projects use these lists.')}</DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_260px]">
          <section aria-labelledby="catalog-sizes-title" className="flex min-w-0 flex-col gap-4">
            <h3 id="catalog-sizes-title" className="text-sm font-semibold">
              {t('Classes (sizes)')}{' '}
              {query.data && <span className="font-normal text-muted-foreground">{inUse}</span>}
            </h3>
            <QueryState query={query}>
              <SizeTable sizes={query.data ?? []} />
            </QueryState>
            <AddSizeForm key={added} autoFocus={added > 0} className="flex gap-3" onAdded={onAdded}>
              {(busy) => (
                <Button type="submit" loading={busy} className="mt-[22px]">
                  <Plus /> {t('Add size')}
                </Button>
              )}
            </AddSizeForm>
          </section>
          <SizeHistory />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SizeHistory() {
  const t = useT();
  const query = useCatalogHistory({ entityType: 'size' });
  return (
    <section
      aria-labelledby="catalog-sizes-history-title"
      className="flex flex-col gap-3 md:border-l md:pl-6"
    >
      <h3 id="catalog-sizes-history-title" className="text-sm font-semibold">
        {t('History of this list')}
      </h3>
      <QueryState query={query}>
        {query.data?.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">{t('No changes yet')}</p>
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto text-[13px]" tabIndex={0}>
            {query.data?.map((entry) => (
              <li key={entry.id} className="py-2.5 first:pt-0">
                <span className="block font-medium">{historySentence(entry, t)}</span>
                <span className="block text-muted-foreground">
                  {entry.user?.displayName ?? t('Unknown')}
                </span>
                <span className="block text-muted-foreground">{formatDateTime(entry.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </section>
  );
}
