'use client';

import { QueryState } from '@/components/common/error-alert';
import { useServerFeatures } from '@/services/catalog-server';
import { ListHistory } from '../list-history';
import { AddServerFeatureForm } from './add-server-feature-form';
import { ServerFeatureList } from './server-feature-list';

/** The server features of Manage lists (picture 14): the list, the add form and the history. */
export function ServerFeaturesTab() {
  const query = useServerFeatures();
  return (
    <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
      <div className="flex min-w-0 flex-col gap-4">
        <QueryState query={query}>
          <ServerFeatureList features={query.data ?? []} />
          <AddServerFeatureForm />
        </QueryState>
      </div>
      <ListHistory entityType="server_feature" />
    </div>
  );
}
