'use client';

import type { CatalogHistoryEntryDTO, CatalogHistoryPoint } from '@tmt/shared';
import { ListChecks } from 'lucide-react';
import { TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { SetLabelPill } from '../set-label-pill';
import { DecisionPill } from './decision-pill';
import { reviewSide, type ReviewSide } from './review-history';
import { touchedText } from './review-texts';

const CELL = 'py-3 align-top text-sm whitespace-normal [overflow-wrap:anywhere]';

/**
 * Before and After of a change to a set: the label, and the points unless they stand in rows of
 * their own below (`pointsBelow`).
 */
export function ReviewCells({
  entry,
  pointsBelow = false,
}: {
  entry: CatalogHistoryEntryDTO;
  pointsBelow?: boolean;
}) {
  return (['before', 'after'] as const).map((side) => (
    <TableCell key={side} className={CELL}>
      <Side side={reviewSide(entry, side)} withPoints={!pointsBelow} />
    </TableCell>
  ));
}

function Side({ side, withPoints }: { side: ReviewSide; withPoints: boolean }) {
  const t = useT();
  const { label, points, same } = side;
  return (
    <div className="flex flex-col items-start gap-2">
      {label && <SetLabelPill label={label} />}
      {withPoints && points && (
        <>
          {points.length === 0 && same === 0 && <span>{t('Nothing changed in the unit.')}</span>}
          {points.map((point, i) => (
            <span key={i} className="flex flex-col items-start gap-1">
              <span className="whitespace-pre-line">{point.text}</span>
              <DecisionPill decision={point.decision} />
              <span className="text-[13px] text-muted-foreground">
                {touchedText(point.functions, t)}
              </span>
              <span className="text-[13px] text-muted-foreground">
                {t('Reason: {reason}', { reason: point.reason })}
              </span>
            </span>
          ))}
          {same > 0 && (
            <span className="text-[13px] text-muted-foreground">
              {t(same === 1 ? '1 other point did not change' : '{n} other points did not change', {
                n: same,
              })}
            </span>
          )}
        </>
      )}
    </div>
  );
}

/** One row per change point below "Changed to Final" (picture 12). */
export function PointRows({ points }: { points: readonly CatalogHistoryPoint[] }) {
  const t = useT();
  return points.map((point, i) => (
    <TableRow key={i} className={i < points.length - 1 ? 'border-b-0' : undefined}>
      <TableCell />
      <TableCell className={CELL}>
        <span className="flex gap-2">
          <ListChecks aria-hidden className="mt-0.5 size-4 flex-none text-muted-foreground" />
          <span>
            <span className="block font-semibold">{t('Change point')}</span>
            <span className="block text-[13px] text-muted-foreground">
              {touchedText(point.functions, t)}
            </span>
          </span>
        </span>
      </TableCell>
      <TableCell colSpan={2} className={CELL}>
        <span className="mr-3 whitespace-pre-line">{point.text}</span>
        <span className="inline-block align-middle">
          <DecisionPill decision={point.decision} />
        </span>
      </TableCell>
      <TableCell className={`${CELL} pr-5 text-[13px]`}>{point.reason}</TableCell>
    </TableRow>
  ));
}
