'use client';

import type { ServerSummary } from '@tmt/shared';
import { useId } from 'react';
import { MonoId } from '@/components/common/mono-id';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { UnchangedModels } from '../unchanged-models';
import { marketText } from './effect-panel';
import { ServerSummaryPill } from './server-pill';
import { serverRestTexts } from './server-texts';
import type { ServerPlan } from './use-server-plan';

const HEAD = 'px-3';
const CELL = 'px-3 py-2 align-top whitespace-normal';

/**
 * What the value does to each model before it is saved, with the exceptions that stay. Models it
 * leaves alone are folded; without a value yet, the list says only what is now.
 */
export function ServerPlanEffects({ plan }: { plan: ServerPlan }) {
  const t = useT();
  const titleId = useId();
  const { rows, complete, context } = plan;
  const stays = complete ? rows.filter((r) => r.effect.changes.length === 0) : [];
  const listed = rows.filter((r) => !stays.includes(r));
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 text-sm">
      <h3 id={titleId} className="font-semibold">
        {complete ? t('What will change when you save') : t('Now|app plan')}
      </h3>
      {listed.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className={HEAD}>{t('Model')}</TableHead>
              <TableHead className={HEAD}>{t('Now|app plan')}</TableHead>
              {complete && <TableHead className={HEAD}>{t('New|app plan')}</TableHead>}
              <TableHead className={HEAD}>
                {complete ? t('Values for one market that stay') : t('Values for one market')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listed.map(({ model, effect }) => (
              <TableRow key={model.id}>
                <TableHead scope="row" className={CELL}>
                  <MonoId>{model.code}</MonoId>
                </TableHead>
                <SummaryCell summary={effect.before} />
                {complete && <SummaryCell summary={effect.after} />}
                <TableCell className={CELL}>
                  {effect.markets.map((value) => (
                    <p key={`${value.cls.id}:${value.market}`}>{marketText(value, context, t)}</p>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {stays.length > 0 && <UnchangedModels models={stays.map((r) => r.model)} />}
    </section>
  );
}

/** The whole model, and what its short text leaves out: a missing value must not look like Off. */
function SummaryCell({ summary }: { summary: ServerSummary }) {
  const t = useT();
  return (
    <TableCell className={CELL}>
      <ServerSummaryPill summary={summary} />
      {serverRestTexts(summary, t).map((text) => (
        <p key={text}>{text}</p>
      ))}
    </TableCell>
  );
}
