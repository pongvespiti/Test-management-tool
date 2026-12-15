'use client';

import { formatMinutes, type CaseVersionDTO, type TestCaseDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { CasePriorityLabel } from '@/components/common/case-priority-label';
import { FieldCaption } from '@/components/common/list-controls';
import { MultilineText } from '@/components/common/multiline-text';
import { TagList } from '@/components/common/tag-list';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatShortDate } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { DiffText, type DiffSide } from './diff-text';
import { plainRows, type ReviewDiff, type StepChange, type StepRow } from './review-case-model';
import { textDiff } from './reviews-model';

/** The three ways to read a case in review (owner's picks A + B of 2026-12-09). */
export const REVIEW_MODES = ['full', 'side', 'changes'] as const;
export type ReviewMode = (typeof REVIEW_MODES)[number];

/** Fields that show their changes inside the text itself, so the change list leaves them out. */
const INLINE_FIELDS = new Set(['Precondition', 'Procedure', 'Expected result']);

const ROW_TONE: Record<StepChange, string> = {
  same: '',
  edited: 'bg-warning/10 shadow-[inset_3px_0_0_var(--warning)]',
  new: 'bg-success/10 shadow-[inset_3px_0_0_var(--success)]',
  removed: 'bg-destructive/5 shadow-[inset_3px_0_0_var(--destructive)]',
};

function ChangeBadge({ change }: { change: StepChange }) {
  const t = useT();
  if (change === 'same') return null;
  return (
    <Badge
      variant="outline"
      className={cn(
        'mt-1 h-5 px-1.5 text-[11px]',
        change === 'edited' && 'border-warning/40 bg-warning/10 text-warning',
        change === 'new' && 'border-success/40 bg-success/10 text-success',
        change === 'removed' && 'border-destructive/40 bg-destructive/10 text-destructive',
      )}
    >
      {change === 'edited' ? t('Edited') : change === 'new' ? t('New') : t('Removed')}
    </Badge>
  );
}

/** Text of one version of a step cell: plain words, or the words with differences marked. */
function StepText({
  row,
  field,
  side,
}: {
  row: StepRow;
  field: 'action' | 'expected';
  side: DiffSide;
}) {
  const item = side === 'was' ? row.was?.item : row.now?.item;
  if (item?.kind === 'shared') {
    return (
      <div className="text-sm">
        {field === 'action' ? (
          <>
            <p className="mb-0.5 text-xs text-muted-foreground">
              {item.name
                ? translateNow('Shared: {sharedStepName}', { sharedStepName: item.name })
                : translateNow('Shared steps #{id}', { id: item.id })}
            </p>
            {item.steps.map((s, i) => (
              <p key={i}>
                {i + 1}. {s.action}
              </p>
            ))}
          </>
        ) : (
          item.steps.map((s, i) => <p key={i}>{s.expected || '—'}</p>)
        )}
      </div>
    );
  }
  if (!item && side !== 'both') return <span className="text-muted-foreground">—</span>;
  const parts = field === 'action' ? row.action : row.expected;
  if (parts.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <p className="text-sm whitespace-multiline">
      <DiffText parts={parts} side={side} />
    </p>
  );
}

function stepNo(row: StepRow, side: 'now' | 'was') {
  const s = side === 'now' ? row.now : row.was;
  if (!s) return '';
  const count = s.item.kind === 'shared' ? Math.max(s.item.steps.length, 1) : 1;
  return count > 1 ? `${s.from}–${s.from + count - 1}` : String(s.from);
}

/** Steps as one table: # · Action · Expected, changed lines tinted and marked. */
function FullSteps({ rows }: { rows: StepRow[] }) {
  const t = useT();
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-12">#</TableHead>
          <TableHead>{t('Action')}</TableHead>
          <TableHead>{t('Expected result')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i} className={cn('align-top', ROW_TONE[r.change])}>
            <TableCell className="align-top">
              {stepNo(r, r.change === 'removed' ? 'was' : 'now')}
            </TableCell>
            <TableCell className="align-top whitespace-normal">
              <StepText row={r} field="action" side="both" />
              <ChangeBadge change={r.change} />
            </TableCell>
            <TableCell className="align-top whitespace-normal">
              <StepText row={r} field="expected" side="both" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Steps with the compared version on the left and the current one on the right (board B). */
function SideBySideSteps({ rows, wasLabel }: { rows: StepRow[]; wasLabel: string }) {
  const t = useT();
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-12">#</TableHead>
          <TableHead>{wasLabel}</TableHead>
          <TableHead>{t('Current version')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i} className={cn('align-top', ROW_TONE[r.change])}>
            <TableCell className="align-top">{stepNo(r, r.now ? 'now' : 'was')}</TableCell>
            {(['was', 'now'] as const).map((side) => (
              <TableCell key={side} className="align-top whitespace-normal">
                {(side === 'was' ? r.was : r.now) ? (
                  <div className="flex flex-col gap-1">
                    <StepText row={r} field="action" side={side} />
                    <div className="text-muted-foreground">
                      <StepText row={r} field="expected" side={side} />
                    </div>
                    {side === 'now' && <ChangeBadge change={r.change} />}
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** One text of the case with the older version on the left and the current one on the right. */
function SideText({
  label,
  now,
  was,
  wasLabel,
}: {
  label: string;
  now: string | null;
  was: unknown;
  wasLabel: string;
}) {
  const t = useT();
  const before = typeof was === 'string' ? was : '';
  const after = now ?? '';
  const parts = textDiff(before, after);
  return (
    <Section label={label}>
      <div className="grid gap-3 min-[40em]:grid-cols-2">
        {(['was', 'now'] as const).map((side) => (
          <div key={side} className="rounded-md border px-3 py-2">
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {side === 'was' ? wasLabel : t('Current version')}
            </p>
            <p className="text-sm whitespace-multiline">
              {(side === 'was' ? before : after) === '' ? (
                <span className="text-muted-foreground">—</span>
              ) : (
                <DiffText parts={parts} side={side} />
              )}
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}

/** A text of the case; with an older version it shows what was dropped and added. */
function DiffedText({ now, was }: { now: string | null; was: unknown }) {
  const before = typeof was === 'string' ? was : '';
  const after = now ?? '';
  if (was === undefined || before === after) return <MultilineText value={now} />;
  return (
    <p className="text-sm whitespace-multiline">
      <DiffText parts={textDiff(before, after)} />
    </p>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <FieldCaption>{label}</FieldCaption>
      {children}
    </div>
  );
}

/** "3 changes since v2" with the kinds of change and the colour key. */
export function ChangeBanner({
  diff,
  wasVersion,
}: {
  diff: ReviewDiff | null;
  wasVersion: number | null;
}) {
  const t = useT();
  if (!diff || wasVersion === null) {
    return (
      <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
        {t('No earlier version to compare with.')}
      </p>
    );
  }
  const total = diff.changes.length;
  const parts: [string, number][] = [
    [t('Edited steps'), diff.counts.edited],
    [t('New steps'), diff.counts.added],
    [t('Removed steps'), diff.counts.removed],
    [t('Other fields'), diff.counts.fields],
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
      <b className="font-semibold">
        {total === 1
          ? t('{count} change since v{version}', { count: total, version: wasVersion })
          : t('{count} changes since v{version}', { count: total, version: wasVersion })}
      </b>
      {parts
        .filter(([, n]) => n > 0)
        .map(([label, n]) => (
          <span key={label} className="text-muted-foreground">
            {label} {n}
          </span>
        ))}
      <span className="flex-1" />
      <span className="rounded bg-destructive/10 px-1 text-destructive line-through">
        {t('removed')}
      </span>
      <span className="rounded bg-success/15 px-1">{t('added')}</span>
    </div>
  );
}

/** Other fields that changed (title, priority, tags …), word by word. */
function FieldChanges({ diff }: { diff: ReviewDiff }) {
  const t = useT();
  const fields = diff.fields.filter((f) => !INLINE_FIELDS.has(f.label));
  if (fields.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 rounded-md border px-3 py-2">
      {fields.map((f) => (
        <div key={f.label} className="text-sm">
          <p className="text-xs font-medium text-muted-foreground">{t(f.label)}</p>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
            <DiffText parts={textDiff(f.before, f.after)} />
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * The case in review, read in full (boards A, B and C): what changed against an older version,
 * the properties, precondition, steps (or procedure and expected text) and tags. `mode` picks the
 * view: the whole case with changes marked in the text, the old and current version side by side,
 * or only the lines that changed.
 */
export function ReviewCaseBody({
  testCase: tc,
  suiteName,
  diff,
  was,
  mode,
}: {
  testCase: TestCaseDTO;
  suiteName: string;
  diff: ReviewDiff | null;
  was: CaseVersionDTO | null;
  mode: ReviewMode;
}) {
  const t = useT();
  const wasData = was?.data;
  const rows = diff?.rows ?? [];
  const shownRows = mode === 'changes' ? rows.filter((r) => r.change !== 'same') : rows;
  const wasLabel = was
    ? t('v{version} · {date}', { version: was.version, date: formatShortDate(was.changedAt) })
    : '';

  const steps =
    tc.template === 'steps' ? (
      <Section label={`${t('Steps')} (${tc.steps.length})`}>
        {diff ? (
          shownRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('No visible field changes')}</p>
          ) : mode === 'side' ? (
            <SideBySideSteps rows={shownRows} wasLabel={wasLabel} />
          ) : (
            <FullSteps rows={shownRows} />
          )
        ) : (
          <FullSteps rows={plainRows(tc.steps)} />
        )}
      </Section>
    ) : mode === 'side' && wasData ? (
      <>
        <SideText
          label={t('Procedure')}
          now={tc.procedure}
          was={wasData.procedure}
          wasLabel={wasLabel}
        />
        <SideText
          label={t('Expected result')}
          now={tc.expected}
          was={wasData.expected}
          wasLabel={wasLabel}
        />
      </>
    ) : (
      <>
        <Section label={t('Procedure')}>
          <DiffedText now={tc.procedure} was={wasData?.procedure} />
        </Section>
        <Section label={t('Expected result')}>
          <DiffedText now={tc.expected} was={wasData?.expected} />
        </Section>
      </>
    );

  if (mode === 'changes') {
    return (
      <div className="flex flex-col gap-4">
        <ChangeBanner diff={diff} wasVersion={was?.version ?? null} />
        {diff && <FieldChanges diff={diff} />}
        {steps}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ChangeBanner diff={diff} wasVersion={was?.version ?? null} />
      {diff && <FieldChanges diff={diff} />}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 min-[48em]:grid-cols-4">
        <Section label={t('Suite · Section')}>
          <p className="text-sm [overflow-wrap:anywhere]">
            {[suiteName, ...tc.sectionPath].join(' · ')}
          </p>
        </Section>
        <Section label={t('Priority')}>
          <div className="text-sm">
            <CasePriorityLabel priority={tc.priority} />
          </div>
        </Section>
        <Section label={t('Estimate')}>
          <p className="text-sm">{formatMinutes(tc.estimateMinutes) || '—'}</p>
        </Section>
        <Section label={t('Linked requirements')}>
          <p className="text-sm [overflow-wrap:anywhere]">{tc.references || '—'}</p>
        </Section>
      </div>
      <Section label={t('Precondition')}>
        <div className="rounded-md bg-muted/50 px-3 py-2">
          <DiffedText now={tc.precondition} was={wasData?.precondition} />
        </div>
      </Section>
      {steps}
      {tc.tags.length > 0 && (
        <Section label={t('Tags')}>
          <TagList tags={tc.tags} max={12} wrap />
        </Section>
      )}
    </div>
  );
}
