'use client';

import type { CatalogPeriodSetDTO } from '@tmt/shared';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogSet } from '@/services/catalog';
import { DecisionPill } from './decision-pill';
import { finalSinceText, touchedText } from './review-texts';

/** "Final since …, same IDs. 2 change points: …" of a reviewed set; the points open below it. */
export function SetReview({ set, code }: { set: CatalogPeriodSetDTO; code: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const { finalisedAt, changePointCounts: counts } = set;
  if (finalisedAt === null) return null;
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="flex flex-col items-start gap-1.5 text-[13px]">
      <div className="flex flex-wrap items-center gap-x-3">
        <span>{finalSinceText(finalisedAt, counts, t)}</span>
        {counts.test_again + counts.no_new_test > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="-ml-2 h-7 px-2 text-primary"
            aria-expanded={open}
            aria-label={t(open ? 'Hide change points: {code}' : 'Show change points: {code}', {
              code,
            })}
            onClick={() => setOpen((v) => !v)}
          >
            <Chevron aria-hidden />
            {open ? t('Hide change points') : t('Show change points')}
          </Button>
        )}
      </div>
      {open && <SetPoints setId={set.id} />}
    </div>
  );
}

function SetPoints({ setId }: { setId: number }) {
  const t = useT();
  const query = useCatalogSet(setId);
  return (
    <QueryState query={query}>
      {query.data && (
        <div className="w-full max-w-4xl rounded-lg border bg-muted/40">
          <ol className="divide-y">
            {query.data.changePoints.map((point) => (
              <li key={point.id} className="flex flex-col gap-1 px-4 py-3">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <b className="font-semibold whitespace-pre-line [overflow-wrap:anywhere]">
                    {point.text}
                  </b>
                  <DecisionPill decision={point.decision} />
                </span>
                <span className="text-muted-foreground [overflow-wrap:anywhere]">
                  {t('Functions: {names}', { names: touchedText(point.functions, t) })}
                </span>
                <span className="text-muted-foreground [overflow-wrap:anywhere]">
                  {t('Reason: {reason}', { reason: point.reason })}
                </span>
              </li>
            ))}
          </ol>
          <p className="border-t px-4 py-2.5 text-muted-foreground">
            {t('Reviewed by {name} on {date}', {
              name: query.data.finalisedBy?.displayName ?? t('Unknown'),
              date: formatDate(query.data.finalisedAt),
            })}
          </p>
        </div>
      )}
    </QueryState>
  );
}
