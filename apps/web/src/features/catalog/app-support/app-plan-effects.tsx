'use client';

import { appSupportChange } from '@tmt/shared';
import { useId, useMemo, useState } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { MonoId } from '@/components/common/mono-id';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { choiceText, effectText, supportState, type PlanChoice } from './app-plan-choice';
import { supportText } from './app-support-texts';
import type { PlanModel } from './use-app-plan';

const HEAD = 'px-3 first:pl-0 last:pr-0';
const CELL = 'px-3 py-2 align-top whitespace-normal first:pl-0 last:pr-0';

/** What the chosen plan does to each model, before it is saved; those it leaves alone are folded. */
export function AppPlanEffects({
  models,
  picked,
}: {
  models: readonly PlanModel[];
  /** Undefined = nothing chosen yet: the list says only what is now. */
  picked: PlanChoice | undefined;
}) {
  const t = useT();
  const titleId = useId();
  const [changed, same] = useMemo(() => {
    if (!picked) return [models, []];
    const stays = (m: PlanModel) =>
      appSupportChange(supportState(m.appSupport), picked.state).kind === 'unchanged';
    return [models.filter((m) => !stays(m)), models.filter(stays)];
  }, [models, picked]);
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 text-sm">
      <h3 id={titleId} className="font-semibold">
        {picked ? t('What changes|app plan') : t('Now|app plan')}
      </h3>
      {changed.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className={HEAD}>{t('Model')}</TableHead>
              <TableHead className={HEAD}>{t('Now|app plan')}</TableHead>
              {picked && (
                <>
                  <TableHead className={HEAD}>{t('New|app plan')}</TableHead>
                  <TableHead className={HEAD}>{t('Kind of change')}</TableHead>
                </>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {changed.map((m) => (
              <TableRow key={m.id}>
                <TableHead scope="row" className={CELL}>
                  <MonoId>{m.code}</MonoId>
                </TableHead>
                <TableCell className={CELL}>{supportText(m.appSupport, t)}</TableCell>
                {picked && (
                  <>
                    <TableCell className={CELL}>{choiceText(picked, t)}</TableCell>
                    <TableCell className={CELL}>{effectText(m.appSupport, picked, t)}</TableCell>
                  </>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {same.length > 0 && <Unchanged models={same} />}
    </section>
  );
}

function Unchanged({ models }: { models: readonly PlanModel[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const text =
    models.length === 1
      ? t('1 model stays as it is')
      : t('{models} stay as they are', { models: pluralize(models.length, 'model') });
  return (
    <div className="text-muted-foreground">
      <p className="flex items-center gap-1">
        <ExpandToggle open={open} label={text} onClick={() => setOpen((v) => !v)} />
        {text}
      </p>
      {open && (
        <p className="pl-7 [overflow-wrap:anywhere]">{models.map((m) => m.code).join(', ')}</p>
      )}
    </div>
  );
}
