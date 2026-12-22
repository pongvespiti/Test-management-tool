'use client';

import {
  filterCatalogFunctions,
  groupCatalogFunctions,
  type CatalogModelDetailDTO,
  type CatalogModelSpecsDTO,
} from '@tmt/shared';
import { ListChecks, Pencil } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { SearchInput } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogModelSpecs } from '@/services/catalog-functions';
import { useOptions } from '@/services/options';
import { SpecSaveBar } from './spec-save-bar';
import { SpecTable } from './spec-table';
import { useSpecEdit } from './use-spec-edit';

/** The declared spec of the functions of a model (picture 2, without the test results). */
export function FunctionsTab({
  model,
  canEdit,
}: {
  model: CatalogModelDetailDTO;
  canEdit: boolean;
}) {
  const specs = useCatalogModelSpecs(model.id);
  const options = useOptions();
  // With the records at hand a failed refresh must not take away the page and the changes on it.
  if (specs.data && options.data)
    return (
      <SpecView
        key={model.id}
        model={model}
        data={specs.data}
        canEdit={canEdit}
        lists={options.data.values}
      />
    );
  return <QueryState query={specs.data ? options : specs}>{null}</QueryState>;
}

function SpecView({
  model,
  data,
  canEdit,
  lists,
}: {
  model: CatalogModelDetailDTO;
  data: CatalogModelSpecsDTO;
  canEdit: boolean;
  lists: NonNullable<ReturnType<typeof useOptions>['data']>['values'];
}) {
  const t = useT();
  const edit = useSpecEdit(model, data, canEdit);
  const [q, setQ] = useState('');
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const shown = filterCatalogFunctions(data.functions, { q, groupName: null });
  const searching = q.trim() !== '';
  const toggle = (name: string) =>
    setClosed((before) => {
      const next = new Set(before);
      if (!next.delete(name)) next.add(name);
      return next;
    });

  // "Edit spec" goes away when pressed, the bar with Save and Cancel when done: keep the focus.
  const card = useRef<HTMLDivElement>(null);
  const wasEditing = useRef(edit.editing);
  useEffect(() => {
    if (wasEditing.current !== edit.editing) card.current?.focus({ preventScroll: true });
    wasEditing.current = edit.editing;
  }, [edit.editing]);

  // The link of a cell of Function support names its function: show that row.
  const [params] = useUrlSearchParams();
  const linked = Number(params.get('function'));
  const markedRow = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    const row = markedRow.current;
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    row.focus({ preventScroll: true });
  }, [linked]);

  if (data.functions.length === 0)
    return (
      <Card className="py-0">
        <EmptyState
          icon={<ListChecks className="size-6" strokeWidth={1.6} />}
          title={t('No functions yet')}
          description={
            canEdit
              ? t('Add the functions in Manage lists on AC models.')
              : t('A lead or manager adds the functions.')
          }
        />
      </Card>
    );

  return (
    <>
      <Card ref={card} tabIndex={-1} className="gap-0 overflow-hidden py-0 outline-none">
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3.5">
          <SearchInput
            aria-label={t('Search functions')}
            placeholder={t('Search function…')}
            value={q}
            onValueChange={setQ}
            onClear={() => setQ('')}
            className="max-w-[300px] min-w-0 flex-[1_1_220px]"
          />
          <p className="ml-auto text-[13px] text-muted-foreground">
            {t('The spec is for all classes of the model.')}
          </p>
          {canEdit && !edit.editing && (
            <Button size="sm" variant="outline" onClick={edit.start}>
              <Pencil /> {t('Edit spec')}
            </Button>
          )}
        </div>
        {shown.length === 0 ? (
          <EmptyState
            compact
            icon={<ListChecks className="size-6" strokeWidth={1.6} />}
            title={t('No functions match')}
          />
        ) : (
          <SpecTable
            groups={groupCatalogFunctions(shown)}
            // A search shows what it found, whatever is folded.
            isOpen={(name) => searching || !closed.has(name)}
            onToggle={toggle}
            edit={edit}
            paths={lists.catalogControlPaths}
            values={lists.catalogSpecValues}
            marked={linked}
            markedRow={markedRow}
          />
        )}
        <p role="status" className="border-t px-5 py-3 text-[13px] text-muted-foreground">
          {searching
            ? t('{shown} of {functions}', {
                shown: shown.length,
                functions: pluralize(data.functions.length, 'function'),
              })
            : pluralize(data.functions.length, 'function')}
        </p>
      </Card>
      {edit.editing && <SpecSaveBar edit={edit} functions={data.functions} />}
    </>
  );
}
