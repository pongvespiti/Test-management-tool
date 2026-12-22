'use client';

import type { CatalogSizeDTO } from '@tmt/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCatalogSizes } from '@/services/catalog';
import { AddSizeForm } from './add-size-form';
import { ListHistory } from './list-history';
import { SizeTable } from './size-table';

/** The class sizes of Manage lists, with their history beside them. */
export function SizesTab() {
  const t = useT();
  const query = useCatalogSizes();
  const [added, setAdded] = useState(0);
  const onAdded = ({ size }: CatalogSizeDTO) => {
    notifySuccess(translateNow('{code} added.', { code: translateNow('Class {size}', { size }) }));
    setAdded((n) => n + 1);
  };
  return (
    <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
      <div className="flex min-w-0 flex-col gap-4">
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
      </div>
      <ListHistory entityType="size" />
    </div>
  );
}
