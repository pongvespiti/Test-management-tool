'use client';

import { compareSpecs, groupByIndoorSw, type CatalogFunctionMatrixDTO } from '@tmt/shared';
import { CircleDashed, GitCompareArrows, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { useRefreshCatalog } from '@/services/catalog';
import { useCatalogFunctionMatrix } from '@/services/catalog-functions';
import { useCatalogCompare } from '@/services/catalog-tests';
import {
  compareTestsOf,
  testsOfUnit,
  untestedCheck,
  type CompareTests,
} from './compare-tests-model';
import { CompareFilterBar } from './compare-page-filter-bar';
import { useCompareUrlState } from './compare-page-url-state';
import {
  countWithoutIds,
  matchesUnit,
  shownGroups,
  unitCount,
  type CompareUnit,
} from './compare-units-model';
import { CompareUnitsTable } from './compare-units-table';
import { UnitsWithoutNumber } from './compare-units-without-number';

const ICON = <GitCompareArrows className="size-6" strokeWidth={1.6} />;

/**
 * Route `/catalog/compare`: which units share an indoor SW number, how they differ and what was
 * already tested on them. As in
 * Function support the page keeps to the height of the window, so that only the table scrolls.
 */
export function ComparePage() {
  const matrix = useCatalogFunctionMatrix();
  const compare = useCatalogCompare();
  return (
    <div className="lg:-mt-4 lg:-mb-9">
      <PageHeader
        title="Compare SW/EEPROM"
        help="catalog-compare"
        subtitle="Look up which units share an SW number and what was already tested."
      />
      <QueryState query={matrix}>
        {matrix.data && <CompareCard data={matrix.data} compare={compare} />}
      </QueryState>
    </div>
  );
}

/** What the filters leave; `units` is worded already, e.g. "17 units". */
function foundText(units: string, groups: number, t: TFunction): string {
  if (groups === 0) return units;
  return groups === 1
    ? t(
        '{units} in 1 indoor SW number. In each group the other units are compared with the first one.',
        { units },
      )
    : t(
        '{units} in {n} indoor SW numbers. In each group the other units are compared with the first one.',
        { units, n: groups },
      );
}

type CompareQuery = ReturnType<typeof useCatalogCompare>;

/**
 * The units and their tests come in two answers. When a set was saved between them, a unit has tests
 * of another set than the table shows: both are read again, once.
 */
function useSameMoment(units: readonly CompareUnit[], tests: CompareTests) {
  const refresh = useRefreshCatalog();
  const asked = useRef(false);
  const differ =
    tests.status === 'ready' && units.some((unit) => testsOfUnit(unit, tests) === undefined);
  useEffect(() => {
    if (!differ || asked.current) return;
    asked.current = true;
    refresh();
  }, [differ, refresh]);
}

function CompareCard({
  data,
  compare,
}: {
  data: CatalogFunctionMatrixDTO;
  /** The comparison works without it. */
  compare: CompareQuery;
}) {
  const t = useT();
  const { models, functions } = data;
  const known = useMemo(() => new Set(models.map((m) => m.id)), [models]);
  const state = useCompareUrlState(known);
  const { filter } = state;
  // Grouped and compared before any filter: the facts of a group are those of all its units.
  const { groups, withoutNumber } = useMemo(() => groupByIndoorSw(models), [models]);
  const comparisons = useMemo(
    () =>
      new Map(
        groups
          .filter((g) => g.units.length > 1)
          .map((g) => [
            g.swIndoor,
            compareSpecs(
              functions,
              g.models.map((m) => m.specs),
              'both',
            ),
          ]),
      ),
    [groups, functions],
  );
  const tests = useMemo(
    () => compareTestsOf({ data: compare.data, isError: compare.isError }),
    [compare.data, compare.isError],
  );
  const isUntested = useMemo(() => untestedCheck(tests), [tests]);
  useSameMoment(
    useMemo(() => groups.flatMap((g) => g.units), [groups]),
    tests,
  );
  const shown = useMemo(
    () => shownGroups(groups, filter, isUntested),
    [groups, filter, isUntested],
  );
  const notGrouped = useMemo(
    () => withoutNumber.filter((unit) => matchesUnit(unit, filter)),
    [withoutNumber, filter],
  );

  if (models.length === 0)
    return (
      <Card className="py-0">
        <EmptyState
          icon={ICON}
          title={t('No AC models yet')}
          description={t('A lead or manager adds the models.')}
        />
      </Card>
    );

  const units = pluralize(unitCount(shown), 'unit');
  const withoutIds = countWithoutIds(withoutNumber, filter);
  // Which units are untested is not known: neither a number nor "none" would be true.
  const isOpenQuestion = filter.view === 'untested' && isUntested === null;
  return (
    <Card className="-mt-1 gap-0 overflow-hidden py-0 lg:max-h-[max(420px,calc(100dvh-164px))]">
      <CompareFilterBar
        models={models}
        groups={groups}
        isUntested={isUntested}
        state={state}
        below={
          <div className="flex flex-wrap items-start gap-x-6 gap-y-1 text-[13px] text-muted-foreground">
            <p role="status" className="leading-7">
              {!isOpenQuestion && foundText(units, shown.length, t)}
            </p>
            <UnitsWithoutNumber units={notGrouped} tests={tests} />
            {withoutIds > 0 && (
              <p className="flex items-center gap-2 leading-7">
                <CircleDashed aria-hidden className="size-4 flex-none" />
                {withoutIds === 1
                  ? t('1 class has no IDs recorded, so this filter cannot find it.')
                  : t('{n} classes have no IDs recorded, so this filter cannot find them.', {
                      n: withoutIds,
                    })}
              </p>
            )}
            {compare.isError && !isOpenQuestion && (
              <p role="alert" className="flex items-center gap-2 leading-7">
                <TriangleAlert aria-hidden className="size-4 flex-none text-warning" />
                {t(
                  compare.data
                    ? 'The earlier tests may be out of date.'
                    : 'The earlier tests could not be read.',
                )}
                <Button
                  variant="link"
                  className="h-auto p-0 text-[13px]"
                  onClick={() => void compare.refetch()}
                >
                  {t('Try again')}
                </Button>
              </p>
            )}
          </div>
        }
      />
      {isOpenQuestion ? (
        <div className="border-t p-4">
          <QueryState query={compare}>{null}</QueryState>
        </div>
      ) : shown.length > 0 ? (
        <CompareUnitsTable groups={shown} functions={comparisons} tests={tests} />
      ) : (
        <div className="border-t">
          {groups.length === 0 ? (
            <EmptyState
              compact
              icon={ICON}
              title={t('No units with an indoor SW number yet')}
              description={t('A lead or manager records the IDs on the page of the model.')}
            />
          ) : (
            <EmptyState
              compact
              icon={ICON}
              title={t('No units with an indoor SW number match')}
              action={
                <Button variant="outline" onClick={state.clearFilters}>
                  {t('Clear filters')}
                </Button>
              }
            />
          )}
        </div>
      )}
    </Card>
  );
}
