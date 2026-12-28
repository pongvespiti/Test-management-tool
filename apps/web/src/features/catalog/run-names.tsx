'use client';

import { RUN_UNIT_NAMED_RUNS, type CatalogRunRefDTO } from '@tmt/shared';
import { useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { RichText } from '@/components/common/rich-text';
import { useT, type TFunction } from '@/lib/i18n';

export type NamedRun = Pick<CatalogRunRefDTO, 'evidenceNo' | 'runCode' | 'place'>;

/** Runs of several projects may have one code: then the plan says which, or the evidence number. */
export const runMarkOf = ({ place, evidenceNo }: NamedRun): string =>
  place?.planDocNo || evidenceNo;

const namesOf = (runs: readonly NamedRun[]): string[] =>
  runs.map((run) =>
    runs.filter((r) => r.runCode === run.runCode).length > 1
      ? `${run.runCode} (${runMarkOf(run)})`
      : run.runCode,
  );

function joined(names: readonly string[], t: TFunction): string {
  if (names.length < 2) return names.join('');
  return t('{list} and {last}', { list: names.slice(0, -1).join(', '), last: names.at(-1)! });
}

/** "RUN-5 and RUN-16", or the first three "and 12 more"; the runs come newest first. */
export function runNamesText(runs: readonly NamedRun[], t: TFunction): string {
  const names = namesOf(runs);
  const more = names.length - RUN_UNIT_NAMED_RUNS;
  if (more <= 0) return joined(names, t);
  const list = names.slice(0, RUN_UNIT_NAMED_RUNS).join(', ');
  return t('{list} and {n} more|runs', { list, n: more });
}

/** The same with "and 12 more" as a button that names the others in place. */
export function RunNames({ runs }: { runs: readonly NamedRun[] }) {
  const t = useT();
  const [isOpen, setOpen] = useState(false);
  const names = namesOf(runs);
  const more = names.length - RUN_UNIT_NAMED_RUNS;
  if (names.length < 2) return <MonoId>{names.join('')}</MonoId>;
  if (isOpen || more <= 0)
    return (
      <RichText
        text="{list} and {last}"
        values={{
          list: <MonoId className="whitespace-normal">{names.slice(0, -1).join(', ')}</MonoId>,
          last: <MonoId>{names.at(-1)}</MonoId>,
        }}
      />
    );
  return (
    <>
      <MonoId className="whitespace-normal">
        {names.slice(0, RUN_UNIT_NAMED_RUNS).join(', ')}
      </MonoId>{' '}
      <button
        type="button"
        className="rounded text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => setOpen(true)}
      >
        {t('and {n} more|runs', { n: more })}
      </button>
    </>
  );
}
