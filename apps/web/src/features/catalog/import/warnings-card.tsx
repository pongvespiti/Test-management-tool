'use client';

import { catalogCodeKey, type CatalogImportWarningDTO } from '@tmt/shared';
import { ExternalLink, Undo2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cellKey, cellSeen, fieldKey, fieldSeen } from './import-questions';
import type { CatalogImportWork } from './use-catalog-import';
import { codeOf, warningText } from './warning-text';

/** So many warnings stand open. */
const OPEN_UP_TO = 8;

/** What the person should know. No warning stops the import; some have a second choice. */
export function WarningsCard({
  warnings,
  work,
}: {
  warnings: readonly CatalogImportWarningDTO[];
  /** Left out for an import that is done: then there is nothing to choose. */
  work?: CatalogImportWork;
}) {
  const t = useT();
  const [all, setAll] = useState(false);
  if (warnings.length === 0) return null;
  const shown = all ? warnings : warnings.slice(0, OPEN_UP_TO);
  return (
    <Card role="region" aria-label={t('Warnings')} className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-baseline gap-x-3 px-5 py-3.5">
        <h2 className="text-base font-semibold">{t('Warnings')}</h2>
        <span className="text-[13px] text-muted-foreground">
          {work ? t('{n}, they do not stop the import', { n: warnings.length }) : warnings.length}
        </span>
      </div>
      <ul>
        {shown.map((w, i) => (
          // Two warnings can be the same; the order of a preview is fixed.
          <li
            key={i}
            className="flex items-center justify-between gap-4 border-t px-5 py-2.5 text-sm"
          >
            <WarningLine warning={w} />
            <WarningAction warning={w} work={work} />
          </li>
        ))}
      </ul>
      {warnings.length > OPEN_UP_TO && (
        <div className="border-t px-3 py-1.5">
          <Button
            size="sm"
            variant="ghost"
            className="text-primary"
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all
              ? t('Show fewer')
              : t('Show all {warnings}', { warnings: pluralize(warnings.length, 'warning') })}
          </Button>
        </div>
      )}
    </Card>
  );
}

function WarningLine({ warning }: { warning: CatalogImportWarningDTO }) {
  const t = useT();
  const code = codeOf(warning);
  return (
    <span className="min-w-0 [overflow-wrap:anywhere]">
      {code && (
        <>
          <MonoId className="font-semibold">{code}</MonoId>
          {': '}
        </>
      )}
      {warningText(warning, t)}
    </span>
  );
}

/** The other choice of a warning, else a link to its model. */
function WarningAction({
  warning: w,
  work,
}: {
  warning: CatalogImportWarningDTO;
  work?: CatalogImportWork;
}) {
  const t = useT();
  const about = codeOf(w) ?? '';
  if (work && w.kind === 'cell_blank') {
    const { code, functionId, controlPath } = w;
    const answer = { seen: cellSeen(w), value: { code, functionId, controlPath } };
    return (
      <Toggle
        on={w.cleared}
        text={t('Set to not known')}
        about={`${about} ${w.functionName}`}
        onChange={(on) => work.answer('clearCells', { [cellKey(w)]: on ? answer : null })}
      />
    );
  }
  if (work && w.kind === 'field_kept' && w.field !== 'markets' && w.field !== 'marketStatus') {
    const answer = { seen: fieldSeen(w), value: { code: w.code, field: w.field } };
    return (
      <Toggle
        on={w.taken}
        text={t('Use the file value')}
        about={about}
        onChange={(on) => work.answer('useFileFields', { [fieldKey(w)]: on ? answer : null })}
      />
    );
  }
  if (work && w.kind === 'size_unknown') {
    const key = catalogCodeKey(w.code);
    const own = work.answers.ids[key];
    if (own)
      return (
        <Toggle
          on={w.adding}
          text={t('Add class {size}', { size: w.size })}
          about={about}
          onChange={(addSize) =>
            work.answer('ids', { [key]: { ...own, value: { ...own.value, addSize } } })
          }
        />
      );
  }
  if (w.modelId === null) return null;
  return (
    <WarningButton asChild>
      <a href={routes.catalogModel(w.modelId)} target="_blank" rel="noreferrer">
        <ExternalLink /> {t('Open model')}
        <span className="sr-only">
          {' '}
          {about} {t('(opens in a new tab)')}
        </span>
      </a>
    </WarningButton>
  );
}

const WarningButton = ({
  children,
  ...props
}: {
  children: ReactNode;
  asChild?: boolean;
  onClick?: () => void;
  'aria-label'?: string;
}) => (
  <Button size="sm" variant="outline" className="flex-none" {...props}>
    {children}
  </Button>
);

/** Does it, or takes it back; the same button, so the focus stays. */
function Toggle({
  on,
  text,
  about,
  onChange,
}: {
  on: boolean;
  text: string;
  about: string;
  onChange: (on: boolean) => void;
}) {
  const t = useT();
  const shown = on ? t('Undo') : text;
  return (
    <WarningButton aria-label={`${shown}: ${about}`} onClick={() => onChange(!on)}>
      {on && <Undo2 />} {shown}
    </WarningButton>
  );
}
