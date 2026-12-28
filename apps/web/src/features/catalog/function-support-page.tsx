'use client';

import { ListChecks } from 'lucide-react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useT } from '@/lib/i18n';
import { useAppVersions } from '@/services/app-versions';
import { useCatalogFunctionMatrix } from '@/services/catalog-functions';
import { useServerSupport } from '@/services/catalog-server';
import { useOptions } from '@/services/options';
import { ManageListsDialog } from './manage-lists-dialog';
import { MATRIX_ICON, MatrixCard, type MatrixProps } from './matrix-card';
import { useCanEditServerFeatures } from './use-catalog-rights';

/**
 * Route `/catalog/functions`: the declared spec and the server features of all models. The page keeps
 * to the height of the
 * window from `lg` up (the space of the shell is taken back with the negative margins), so that
 * only the table scrolls.
 */
export function FunctionSupportPage() {
  const matrix = useCatalogFunctionMatrix();
  const support = useServerSupport();
  const versions = useAppVersions();
  const options = useOptions();
  const t = useT();
  // With data at hand a failed refresh must not take away the table and an open panel.
  const loading = [matrix, support, versions, options].find((query) => !query.data);
  return (
    <div className="lg:-mt-4 lg:-mb-9">
      <PageHeader
        title="Function support"
        help="catalog-functions"
        meta={t('One list for all projects.')}
        actions={<ManageServerFeatures />}
      />
      {matrix.data && support.data && versions.data && options.data ? (
        <MatrixData
          data={matrix.data}
          support={support.data}
          versions={versions.data}
          lists={options.data.values}
        />
      ) : (
        <QueryState query={loading ?? matrix}>{null}</QueryState>
      )}
    </div>
  );
}

/** Opens Manage lists at the server features; only for people who may change them. */
function ManageServerFeatures() {
  const t = useT();
  const canEdit = useCanEditServerFeatures();
  const [opened, lists] = useDisclosure();
  if (!canEdit) return null;
  return (
    <>
      <Button variant="outline" onClick={lists.open}>
        <ListChecks /> {t('Manage server features')}
      </Button>
      {opened && <ManageListsDialog tab="server" onClose={lists.close} />}
    </>
  );
}

function MatrixData(props: MatrixProps) {
  const t = useT();
  const { data, support } = props;
  if (data.models.length > 0 && data.functions.length + support.features.length > 0)
    return <MatrixCard {...props} />;
  const [title, description] =
    data.models.length === 0
      ? [t('No AC models yet'), t('A lead or manager adds the models.')]
      : [t('No functions yet'), t('A lead or manager adds the functions.')];
  return (
    <Card className="py-0">
      <EmptyState icon={MATRIX_ICON} title={title} description={description} />
    </Card>
  );
}
