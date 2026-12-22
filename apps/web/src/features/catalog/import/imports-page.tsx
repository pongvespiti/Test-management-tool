'use client';

import type { CatalogImportDTO } from '@tmt/shared';
import { FileSpreadsheet, FileUp } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { formatDateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useCatalogImport, useCatalogImports } from '@/services/catalog-imports';
import { ManageListsDialog, type CatalogListTab } from '../manage-lists-dialog';
import { useCanEditCatalog } from '../use-catalog-rights';
import { ChangesCard } from './changes-card';
import { ImportResult } from './import-result';
import { WarningsCard } from './warnings-card';

/** Route `/catalog/imports`: past imports; `?import=<id>` shows what one of them changed. */
export function CatalogImportsPage() {
  const [params] = useUrlSearchParams();
  const id = Number(params.get('import'));
  return Number.isInteger(id) && id > 0 ? <PastImport key={id} id={id} /> : <ImportList />;
}

function ImportList() {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const query = useCatalogImports();
  return (
    <>
      <PageHeader
        title="Past imports"
        help="catalog-imports"
        breadcrumbs={[{ label: 'AC models', href: routes.catalog }, { label: 'Past imports' }]}
        actions={
          canEdit && (
            <Button asChild>
              <Link href={routes.catalogImport}>
                <FileUp /> {t('Import from Excel')}
              </Link>
            </Button>
          )
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        <QueryState query={query}>
          {query.data?.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet className="size-6" strokeWidth={1.6} />}
              title={t('No imports yet')}
              description={t('Each confirmed import is listed here with what it changed.')}
            />
          ) : (
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow className={HEAD_ROW}>
                  <TableHead className={cn(TH, 'pl-5')}>{t('File')}</TableHead>
                  <TableHead className={TH}>{t('Date and person')}</TableHead>
                  <TableHead className={cn(TH, 'text-right')}>{t('Models in the file')}</TableHead>
                  <TableHead className={cn(TH, 'text-right')}>{t('Added|history')}</TableHead>
                  <TableHead className={cn(TH, 'text-right')}>{t('Changed')}</TableHead>
                  <TableHead className={cn(TH, 'pr-5 text-right')}>
                    {t('Not in the file')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data?.map((row) => (
                  <ImportRow key={row.id} row={row} />
                ))}
              </TableBody>
            </Table>
          )}
        </QueryState>
      </Card>
    </>
  );
}

function ImportRow({ row }: { row: CatalogImportDTO }) {
  const t = useT();
  const { stats } = row;
  const NUMBER = 'py-2.5 text-right text-sm tabular-nums';
  return (
    <TableRow>
      <TableCell className="py-2.5 pl-5 text-sm whitespace-normal [overflow-wrap:anywhere]">
        <Link
          href={routes.catalogImports(row.id)}
          className="rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {row.fileName}
        </Link>
        <span className="block text-[13px] text-muted-foreground">
          {t('Sheet “{sheet}”', { sheet: row.sheet })}
        </span>
      </TableCell>
      <TableCell className="py-2.5 text-[13px]">
        <span className="block">{formatDateTime(row.importedAt)}</span>
        <span className="block text-muted-foreground">
          {row.importedBy?.displayName ?? t('Unknown')}
        </span>
      </TableCell>
      <TableCell className={NUMBER}>{stats.models}</TableCell>
      <TableCell className={NUMBER}>{stats.added}</TableCell>
      <TableCell className={NUMBER}>{stats.changed}</TableCell>
      <TableCell className={cn(NUMBER, 'pr-5')}>{stats.missing}</TableCell>
    </TableRow>
  );
}

function PastImport({ id }: { id: number }) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const query = useCatalogImport(id);
  const [listTab, setListTab] = useState<CatalogListTab | null>(null);
  const { data } = query;
  return (
    <>
      <PageHeader
        title={data ? <span>{data.fileName}</span> : 'Past import'}
        help="catalog-imports"
        breadcrumbs={[
          { label: 'AC models', href: routes.catalog },
          { label: 'Past imports', href: routes.catalogImports() },
          { label: data ? <span>{data.fileName}</span> : 'Past import' },
        ]}
      />
      <QueryState query={query}>
        {data && (
          <div className="flex flex-col gap-5">
            <ImportResult result={data} onOpenLists={canEdit ? setListTab : undefined} />
            <ChangesCard
              title={t('Changes')}
              empty={t('Nothing changed.')}
              changes={data.changes}
            />
            <WarningsCard warnings={data.warnings} />
          </div>
        )}
      </QueryState>
      {listTab && <ManageListsDialog tab={listTab} onClose={() => setListTab(null)} />}
    </>
  );
}
