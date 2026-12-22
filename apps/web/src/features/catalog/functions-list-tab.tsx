'use client';

import { QueryState } from '@/components/common/error-alert';
import { useCatalogFunctions } from '@/services/catalog-functions';
import { AddFunctionForm } from './add-function-form';
import { FunctionList } from './function-list';
import { ListHistory } from './list-history';

/** The unit functions of Manage lists: the list by group, the add form and the history. */
export function FunctionsListTab() {
  const query = useCatalogFunctions();
  return (
    <div className="grid min-w-0 gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
      <div className="flex min-w-0 flex-col gap-4">
        <QueryState query={query}>
          <FunctionList functions={query.data ?? []} />
          <AddFunctionForm functions={query.data ?? []} />
        </QueryState>
      </div>
      <ListHistory entityType="function" functions={query.data} />
    </div>
  );
}
