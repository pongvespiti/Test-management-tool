'use client';

import { lastMarketStatusChange, type CatalogModelDetailDTO } from '@tmt/shared';
import { Pencil } from 'lucide-react';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatDateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { useCatalogHistory } from '@/services/catalog';
import { CardFact, CardFacts } from './card-facts';
import { classStatusSummary, sizesText } from './class-status-model';
import { MarketStatusPill } from './market-status-pill';

/** Market status of the model, the classes that differ, and who changed it last (picture 5). */
export function MarketStatusCard({
  model,
  onEdit,
}: {
  model: CatalogModelDetailDTO;
  /** Left out for people who may only read. */
  onEdit?: () => void;
}) {
  const t = useT();
  const { asModel, own } = classStatusSummary(model);
  return (
    <Card className="gap-3 px-6 py-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold">{t('Market status')}</h2>
        {onEdit && (
          <Button
            size="sm"
            variant="outline"
            aria-label={t('Edit {code}', { code: model.code })}
            onClick={onEdit}
          >
            <Pencil /> {t('Edit')}
          </Button>
        )}
      </div>
      <p className="text-xl font-semibold">{CATALOG_MARKET_STATUS_LABELS[model.marketStatus]}</p>
      <CardFacts>
        {asModel.length > 0 && (
          <CardFact
            name={t(asModel.length === 1 ? 'Class {size}' : 'Classes {sizes}', {
              size: sizesText(asModel),
              sizes: sizesText(asModel),
            })}
          >
            {t('Same as the model')}
          </CardFact>
        )}
        {own.map(({ cls, status }) => (
          <CardFact key={cls.id} name={t('Class {size}', { size: cls.size })}>
            <span className="flex flex-wrap items-center gap-2">
              <MarketStatusPill status={status} />
              {t('Set for this class only')}
            </span>
          </CardFact>
        ))}
        <CardFact name={t('Last changed')}>
          <LastChange modelId={model.id} />
        </CardFact>
      </CardFacts>
    </Card>
  );
}

/** From the history: `updatedAt` of the model also moves when another value changes. */
function LastChange({ modelId }: { modelId: number }) {
  const t = useT();
  const history = useCatalogHistory({ modelId });
  if (history.isPending) return <Spinner className="size-4 animate-spin text-muted-foreground" />;
  if (!history.data)
    return <ErrorAlert error={history.error} onRetry={() => void history.refetch()} />;
  const change = lastMarketStatusChange(history.data);
  if (!change) return <>—</>;
  return (
    <>
      {t('{name}, {date}', {
        name: change.user?.displayName ?? t('Unknown'),
        date: formatDateTime(change.at),
      })}
    </>
  );
}
