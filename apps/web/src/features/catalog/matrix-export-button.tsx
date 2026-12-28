'use client';

import { Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { notifyError } from '@/lib/notify';
import {
  downloadCatalogFunctionMatrix,
  type CatalogMatrixView,
} from '@/services/catalog-functions';

/** Saves Function support, as it is filtered and ordered now, as an Excel file. */
export function MatrixExportButton({
  view,
  disabled,
}: {
  view: CatalogMatrixView;
  disabled?: boolean;
}) {
  const t = useT();
  const [exporting, setExporting] = useState(false);
  const download = async () => {
    setExporting(true);
    try {
      await downloadCatalogFunctionMatrix(view);
    } catch (err) {
      notifyError(err, 'Could not download the workbook');
    } finally {
      setExporting(false);
    }
  };
  return (
    <Button
      variant="outline"
      title={t(
        'Download these models as an Excel file. It has every function that fits the group and search, also hidden columns, and no server features.',
      )}
      loading={exporting}
      disabled={disabled}
      onClick={() => void download()}
    >
      {!exporting && <Download />}
      {t('Excel')}
    </Button>
  );
}
