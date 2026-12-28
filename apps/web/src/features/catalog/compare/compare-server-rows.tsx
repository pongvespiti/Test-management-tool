'use client';

import { Server } from 'lucide-react';
import { Fragment } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TableBody, TableCell, TableHead, TableRow } from '@/components/ui/table';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FunctionName } from '../function-name';
import { notReleasedText, serverStateText } from '../server/server-texts';
import { COMPARISON_WIDTH } from './compare-functions-columns';
import { COMPARE_CELL, CompareRow, ComparisonCell, type CompareLayout } from './compare-row';
import type { ComparedServer, ComparedServerFeature } from './compare-server-model';
import { CompareServerValue } from './compare-server-value';

/**
 * The last group of Compare functions: the server features at one app version. Without `all`, those
 * that are equal share one line.
 */
export function CompareServerRows({
  server,
  layout,
  all,
  headClass,
  onVersion,
}: {
  server: ComparedServer;
  layout: CompareLayout;
  all: boolean;
  /** Look of the heading of a group. */
  headClass: string;
  onVersion: (versionId: number) => void;
}) {
  const { features } = server;
  const rows = all ? features : features.filter((f) => f.state !== 'same');
  const equal = all ? [] : features.filter((f) => f.state === 'same');
  const span = layout.drawn.length + 2;
  return (
    <TableBody>
      <TableRow className="bg-muted hover:bg-muted">
        <TableHead scope="rowgroup" colSpan={span} className={headClass}>
          <GroupHeading server={server} onVersion={onVersion} />
        </TableHead>
      </TableRow>
      {rows.map((row) => (
        <CompareRow
          key={row.feature.id}
          fn={row.feature}
          layout={layout}
          word={row.state}
          value={(_, place) => <CompareServerValue cell={row.cells[place]!} />}
        />
      ))}
      {equal.length > 0 && (
        <TableRow className="bg-card">
          <TableCell colSpan={span - 1} className={cn(COMPARE_CELL, 'pl-5 whitespace-normal')}>
            <EqualFeatures features={equal} server={server} />
          </TableCell>
          <ComparisonCell pins={layout.pins} count={layout.count} word="same" />
        </TableRow>
      )}
    </TableBody>
  );
}

/** The name of the group and the version its values are for; in view while the table scrolls. */
function GroupHeading({
  server: { version, live, choices },
  onVersion,
}: {
  server: ComparedServer;
  onVersion: (versionId: number) => void;
}) {
  const t = useT();
  return (
    <div className="sticky left-5 ml-1 inline-flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="flex items-center gap-2">
        <Server aria-hidden className="size-4 text-muted-foreground" />
        {t('From server')}
      </span>
      {version && (
        <Select value={String(version.id)} onValueChange={(id) => onVersion(Number(id))}>
          <SelectTrigger size="sm" aria-label={t('App version|server')} className="font-normal">
            <span className="flex gap-1">
              {t('App version|server')}:{' '}
              <b className="font-semibold">
                <SelectValue />
              </b>
            </span>
          </SelectTrigger>
          <SelectContent>
            {choices.map((v) => (
              <SelectItem key={v.id} value={String(v.id)}>
                {v.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {version && !live && (
        <span className="text-[13px] font-normal text-muted-foreground">
          {notReleasedText([version], t)}
        </span>
      )}
    </div>
  );
}

/** "No difference in 2 features: Air card on, GPS Interlock off". */
function EqualFeatures({
  features,
  server,
}: {
  features: readonly ComparedServerFeature[];
  server: ComparedServer;
}) {
  const t = useT();
  return (
    // As wide as the visible part of a table that scrolls (its box is the container).
    <p
      className="sticky left-5 inline-block"
      style={{ maxWidth: `calc(100cqw - ${COMPARISON_WIDTH}px - 2.5rem)` }}
    >
      {t('No difference in {features}:', { features: pluralize(features.length, 'feature') })}{' '}
      {features.map((row, i) => (
        <Fragment key={row.feature.id}>
          {i > 0 && ', '}
          <FunctionName fn={row.feature} /> {equalText(row, server, t)}
        </Fragment>
      ))}
    </p>
  );
}

/** What all columns have, as the end of "Air card …". */
function equalText(
  { cells, notYet }: ComparedServerFeature,
  { version }: ComparedServer,
  t: TFunction,
): string {
  const { value, summary } = cells[0]!;
  if (notYet)
    return version
      ? t('not on in {version}|compare', { version: version.name })
      : t('not on in every version|compare');
  if (value === 'on') return t('on|compare');
  if (value === 'off') return t('off|compare');
  return t('in part ({value})|compare', { value: serverStateText(summary, t) });
}
