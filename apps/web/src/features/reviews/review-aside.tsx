'use client';

import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import { Check, ExternalLink, MessageSquareWarning } from 'lucide-react';
import Link from 'next/link';
import { QueryState } from '@/components/common/error-alert';
import { FieldCaption } from '@/components/common/list-controls';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { diffCaseVersions, type FieldChange } from '@/features/cases/case-diff';
import { REVIEW_BUTTON } from '@/features/cases/review-dialogs';
import { caseLink } from '@/features/cases/use-cases-url-state';
import { formatDateTime, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { useCaseVersions } from '@/services/library';
import { wordDiff } from './reviews-model';

/** One field with its words dropped (struck through, red) and added (green). */
function ChangedField({ change }: { change: FieldChange }) {
  const t = useT();
  const parts = wordDiff(change.before, change.after);
  return (
    <div className="text-sm">
      <p className="text-xs font-medium text-muted-foreground">{t(change.label)}</p>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
        {parts.map((p, i) =>
          p.kind === 'same' ? (
            <span key={i}>{p.text}</span>
          ) : (
            <span
              key={i}
              className={cn(
                'rounded px-0.5',
                p.kind === 'removed'
                  ? 'bg-destructive/10 text-destructive line-through'
                  : 'bg-success/15 text-foreground',
              )}
            >
              {p.text}
            </span>
          ),
        )}
      </p>
    </div>
  );
}

/** "What changed": the newest version of the case against the one before it. */
function WhatChanged({ testCase, fieldDefs }: { testCase: TestCaseDTO; fieldDefs: FieldDef[] }) {
  const t = useT();
  const { projectId } = useProject();
  const versions = useCaseVersions(projectId, testCase.id);
  const [newest, previous] = versions.data ?? [];
  const changes =
    newest && previous ? diffCaseVersions(newest.data, previous.data, fieldDefs, () => null) : null;
  return (
    <QueryState query={versions}>
      {changes === null ? (
        <p className="text-sm text-muted-foreground">{t('No earlier version to compare with.')}</p>
      ) : changes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('No visible field changes')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {changes.map((c) => (
            <ChangedField key={c.label} change={c} />
          ))}
        </div>
      )}
    </QueryState>
  );
}

/**
 * The case picked in the queue (board 4E): who asked and why, what changed in its newest version,
 * and the two decisions for a lead.
 */
export function ReviewAside({
  testCase,
  fieldDefs,
  canDecide,
  onApprove,
  onSendBack,
}: {
  testCase: TestCaseDTO;
  fieldDefs: FieldDef[];
  canDecide: boolean;
  onApprove: () => void;
  onSendBack: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const r = testCase.review;
  return (
    <Card className="sticky top-4 gap-4 p-5" aria-label={t('Selected case')}>
      <div>
        <p className="text-xs text-primary">
          <MonoId>{testCase.displayId}</MonoId> · {t('Version')} {testCase.version}
        </p>
        <h2 className="mt-1 text-base font-semibold [overflow-wrap:anywhere]">{testCase.title}</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('Requested by {name}', { name: r.requestedBy?.displayName ?? '—' })}
        {r.requestedAt && (
          <span title={formatDateTime(r.requestedAt)}> · {formatShortDate(r.requestedAt)}</span>
        )}
        {r.note && <span className="whitespace-pre-wrap"> · “{r.note}”</span>}
      </p>
      <div>
        <FieldCaption>{t('What changed')}</FieldCaption>
        <WhatChanged testCase={testCase} fieldDefs={fieldDefs} />
      </div>
      <div className="flex flex-wrap gap-2">
        {canDecide && (
          <>
            <Button className={REVIEW_BUTTON.approve} onClick={onApprove}>
              <Check /> {t('Approve')}
            </Button>
            <Button variant="outline" onClick={onSendBack}>
              <MessageSquareWarning /> {t('Send back with a note')}
            </Button>
          </>
        )}
        <Button asChild variant="ghost" className="text-primary">
          <Link href={caseLink(projectId, testCase)}>
            <ExternalLink /> {t('Open in the library')}
          </Link>
        </Button>
      </div>
    </Card>
  );
}
