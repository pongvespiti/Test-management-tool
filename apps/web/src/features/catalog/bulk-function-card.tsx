'use client';

import {
  catalogSpecKey,
  type CatalogControlPath,
  type CatalogFunctionRefDTO,
  type CatalogSpecValue,
} from '@tmt/shared';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { tallyValues } from './bulk-spec-model';
import { FunctionName } from './function-name';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';
import { SpecChip, SpecValueText } from './spec-value';
import type { BulkSpec } from './use-bulk-spec';

const KEEP = 'keep';
const COLUMNS = 'grid grid-cols-1 gap-x-2 gap-y-1 px-4 sm:grid-cols-[5.5rem_1fr_12rem]';

/** One function: what the models have now per control path, and the new value. */
export function BulkFunctionCard({
  bulk,
  fn,
  paths,
  specValues,
}: {
  bulk: BulkSpec;
  fn: CatalogFunctionRefDTO;
  paths: readonly CatalogControlPath[];
  specValues: readonly CatalogSpecValue[];
}) {
  const t = useT();
  const chosen = paths.some((p) => bulk.choices.has(catalogSpecKey(fn.id, p)));
  return (
    <section aria-label={fn.name} className="rounded-xl border bg-card pb-1">
      <header className="flex flex-wrap items-center gap-x-3 px-4 pt-2">
        <h3 className="mr-auto text-sm font-semibold">
          <FunctionName fn={fn} />
        </h3>
        {chosen && bulk.functions.length > 1 && (
          <Button
            variant="link"
            size="sm"
            className="px-0"
            onClick={() => bulk.copyToOthers(fn.id)}
          >
            {t('Use these values for the other functions too')}
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('Remove {name}|function', { name: fn.name })}
          onClick={() => bulk.toggleFunction(fn.id, false)}
        >
          <X />
        </Button>
      </header>
      <div className={cn(COLUMNS, 'border-y py-2 text-xs text-muted-foreground max-sm:hidden')}>
        <span>{t('Control path')}</span>
        <span>{t('Now, number of models')}</span>
        <span>{t('New value')}</span>
      </div>
      {paths.map((path) => (
        <PathRow key={path} bulk={bulk} fn={fn} path={path} specValues={specValues} />
      ))}
    </section>
  );
}

function PathRow({
  bulk,
  fn,
  path,
  specValues,
}: {
  bulk: BulkSpec;
  fn: CatalogFunctionRefDTO;
  path: CatalogControlPath;
  specValues: readonly CatalogSpecValue[];
}) {
  const t = useT();
  const counts = tallyValues(bulk.snapshot, fn.id, path);
  const value = bulk.choices.get(catalogSpecKey(fn.id, path));
  const total = bulk.snapshot.models.length;
  const changing = value ? total - (counts.get(value) ?? 0) : 0;
  const note = !value
    ? t('No change')
    : changing === 0
      ? t('All have this value already')
      : t('{n} of {models} change', { n: changing, models: pluralize(total, 'model') });
  const label = t('{name}: new value', {
    name: t(CONTROL_PATH_TEXTS[path].cell, { name: fn.name }),
  });
  return (
    <div className={cn(COLUMNS, 'items-start border-b py-3 last:border-b-0')}>
      <span className="pt-1.5 text-sm">{t(CONTROL_PATH_TEXTS[path].toggle)}</span>
      <ul className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
        {specValues
          .filter((v) => counts.has(v))
          .map((v) => (
            <li key={v} className="flex items-center gap-1.5 text-sm font-semibold">
              <SpecChip value={v} />
              <span className="sr-only">{t(SPEC_VALUE_TEXTS[v].label)}</span>
              {counts.get(v)}
            </li>
          ))}
      </ul>
      <div className="flex flex-col gap-1">
        <Select
          value={value ?? KEEP}
          onValueChange={(next) =>
            bulk.choose(fn.id, path, specValues.find((v) => v === next) ?? null)
          }
        >
          <SelectTrigger
            aria-label={label}
            className={cn('w-full', value && 'border-primary bg-accent text-accent-foreground')}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={KEEP}>{t('Keep as it is')}</SelectItem>
            {specValues.map((v) => (
              <SelectItem key={v} value={v}>
                <SpecValueText value={v} strong />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">{note}</span>
      </div>
    </div>
  );
}
