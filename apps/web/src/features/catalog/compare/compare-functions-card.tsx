'use client';

import type {
  AppVersionDTO,
  CatalogControlPath,
  CatalogFunctionRefDTO,
  CatalogServerSupportDTO,
} from '@tmt/shared';
import { useMemo, useRef } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { SegmentedControl } from '@/components/common/list-controls';
import { Card } from '@/components/ui/card';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { NoDifferences } from './compare-functions-empty';
import {
  compareColumns,
  pathWithDifferences,
  shownGroups,
  type ComparedColumn,
} from './compare-functions-model';
import { CompareFunctionsSummary } from './compare-functions-summary';
import { CompareFunctionsTable } from './compare-functions-table';
import { pathTexts } from './compare-functions-texts';
import type { useCompareFunctionsUrl } from './compare-functions-url';
import { compareServer } from './compare-server-model';

/** The switches, the table and its counts, for two or more units or models. */
export function CompareFunctionsCard({
  functions,
  columns,
  paths,
  support,
  versions,
  state,
  notes,
}: {
  functions: readonly CatalogFunctionRefDTO[];
  columns: readonly ComparedColumn[];
  paths: readonly CatalogControlPath[];
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
  state: ReturnType<typeof useCompareFunctionsUrl>;
  /** What the address asked for and is not compared. */
  notes: readonly string[];
}) {
  const t = useT();
  const texts = pathTexts(t);
  const path = paths.find((p) => p === state.path) ?? paths[0]!;
  const comparisons = useMemo(() => compareColumns(functions, columns), [functions, columns]);
  const comparison = comparisons[path];
  const { counts, total } = comparison;
  const groups = useMemo(
    () => shownGroups(functions, comparison, state.all),
    [functions, comparison, state.all],
  );
  const server = useMemo(
    () =>
      support.features.length > 0
        ? compareServer(columns, support, versions, state.versionId)
        : null,
    [columns, support, versions, state.versionId],
  );
  const other = pathWithDifferences(paths, path, comparisons);
  // The buttons of the empty table go away with it; the focus then moves to the switches.
  const switches = useRef<HTMLDivElement>(null);
  const fromEmpty = (change: () => void) => {
    change();
    switches.current?.focus();
  };

  if (total === 0 && !server)
    return (
      <Card className="py-0">
        <EmptyState
          title={t('No functions yet')}
          description={t('A lead or manager adds the functions.')}
        />
      </Card>
    );
  return (
    <Card className="gap-0 overflow-clip py-0">
      {(total > 0 || notes.length > 0) && (
        <div
          ref={switches}
          role="group"
          aria-label={t('What the table shows')}
          tabIndex={-1}
          className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 outline-none"
        >
          {total > 0 && (
            <>
              <SegmentedControl
                aria-label={t('Functions')}
                size="default"
                value={state.all ? 'all' : 'different'}
                onChange={(v) => state.setAll(v === 'all')}
                options={[
                  {
                    value: 'different',
                    label: t('Only differences ({n})', { n: counts.different }),
                  },
                  {
                    value: 'all',
                    label: t('All {functions}', { functions: pluralize(total, 'function') }),
                  },
                ]}
              />
              <SegmentedControl
                aria-label={t('Control path')}
                size="default"
                value={path}
                onChange={state.setPath}
                options={paths.map((p) => ({
                  value: p,
                  label: texts[p].toggle(comparisons[p].counts.different),
                }))}
              />
            </>
          )}
          {notes.length > 0 && (
            <p className="basis-full text-sm text-muted-foreground">{notes.join(' ')}</p>
          )}
        </div>
      )}
      <CompareFunctionsTable
        label={t('Functions compared')}
        columns={columns}
        groups={groups}
        comparison={comparison}
        path={path}
        server={server}
        // Without a function there is no switch for it.
        all={state.all || total === 0}
        onVersion={state.setVersion}
        noDifferences={
          total > 0 &&
          groups.length === 0 && (
            <NoDifferences
              path={path}
              unknown={counts.unknown}
              total={total}
              other={other && { path: other, count: comparisons[other].counts.different }}
              onPath={(p) => fromEmpty(() => state.setPath(p))}
              onAll={() => fromEmpty(() => state.setAll(true))}
            />
          )
        }
      />
      {total > 0 && (
        <CompareFunctionsSummary
          comparisons={comparisons}
          path={path}
          withServer={server !== null}
        />
      )}
    </Card>
  );
}
