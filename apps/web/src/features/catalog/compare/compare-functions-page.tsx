'use client';

import type {
  AppVersionDTO,
  CatalogControlPath,
  CatalogFunctionMatrixDTO,
  CatalogServerSupportDTO,
} from '@tmt/shared';
import { useMemo } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAppVersions } from '@/services/app-versions';
import { useCatalogFunctionMatrix } from '@/services/catalog-functions';
import { useServerSupport } from '@/services/catalog-server';
import { useOptions } from '@/services/options';
import { CompareFunctionsCard } from './compare-functions-card';
import { TooFewToCompare } from './compare-functions-empty';
import { MIN_COMPARED, modelColumns, unitColumns } from './compare-functions-model';
import { useCompareFunctionsUrl } from './compare-functions-url';

/**
 * Route `/catalog/compare/functions`: the declared spec and the server features side by side, of the units with one indoor
 * SW number (`?sw=`) or of models ticked in Function support (`?models=`).
 */
export function CompareFunctionsPage() {
  const matrix = useCatalogFunctionMatrix();
  const support = useServerSupport();
  const versions = useAppVersions();
  const options = useOptions();
  const { sw } = useCompareFunctionsUrl();
  if (matrix.data && support.data && versions.data && options.data)
    return (
      <Compared
        data={matrix.data}
        support={support.data}
        versions={versions.data}
        paths={options.data.values.catalogControlPaths}
        max={options.data.limits.catalog.maxCompareModels}
      />
    );
  const loading = [matrix, support, versions, options].find((query) => !query.data) ?? matrix;
  return (
    <>
      <CompareFunctionsHeader sw={sw} />
      <QueryState query={loading}>{null}</QueryState>
    </>
  );
}

function CompareFunctionsHeader({ sw, subtitle }: { sw: string; subtitle?: string }) {
  return (
    <PageHeader
      title="Compare functions"
      help="catalog-compare-functions"
      subtitle={subtitle}
      breadcrumbs={
        sw
          ? [{ label: 'Compare SW/EEPROM', href: routes.catalogCompare() }, { label: sw }]
          : [
              { label: 'Function support', href: routes.catalogFunctions },
              { label: 'Compare functions' },
            ]
      }
    />
  );
}

function Compared({
  data: { models, functions },
  support,
  versions,
  paths,
  max,
}: {
  data: CatalogFunctionMatrixDTO;
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
  paths: readonly CatalogControlPath[];
  max: number;
}) {
  const t = useT();
  const state = useCompareFunctionsUrl();
  const { sw, modelIds } = state;
  const { columns, missing, over } = useMemo(
    () =>
      sw
        ? { columns: unitColumns(models, sw), missing: 0, over: 0 }
        : modelColumns(models, modelIds, max),
    [models, sw, modelIds, max],
  );
  if (columns.length < MIN_COMPARED)
    return (
      <>
        <CompareFunctionsHeader sw={sw} />
        <TooFewToCompare sw={sw} count={columns.length} />
      </>
    );
  const notes = [
    missing > 0 &&
      t('Not found or no longer in use: {models}.', { models: pluralize(missing, 'model') }),
    over > 0 && t('Only the first {max} models are compared, {n} left out.', { max, n: over }),
  ].filter((note) => note !== false);
  return (
    <>
      <CompareFunctionsHeader
        sw={sw}
        subtitle={
          sw
            ? t('{units} with SW indoor {sw}', { units: pluralize(columns.length, 'unit'), sw })
            : t('{models} ticked in Function support', {
                models: pluralize(columns.length, 'model'),
              })
        }
      />
      <CompareFunctionsCard
        functions={functions}
        columns={columns}
        paths={paths}
        support={support}
        versions={versions}
        state={state}
        notes={notes}
      />
    </>
  );
}
