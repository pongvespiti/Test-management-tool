'use client';

import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import { Check, ExternalLink, Maximize2, MessageSquareWarning } from 'lucide-react';
import Link from 'next/link';
import { QueryState } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Kbd } from '@/components/ui/kbd';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { REVIEW_BUTTON } from '@/features/cases/review-dialogs';
import { caseLink } from '@/features/cases/use-cases-url-state';
import { formatDateTime, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { REVIEW_MODES, ReviewCaseBody, type ReviewMode } from './review-case-body';
import { useReviewDiff } from './use-review-diff';

/** Who asked, when and why: the line under a case title in the aside and the reader. */
export function RequestLine({ testCase }: { testCase: TestCaseDTO }) {
  const t = useT();
  const r = testCase.review;
  return (
    <p className="text-sm text-muted-foreground">
      {t('Requested by {name}', { name: r.requestedBy?.displayName ?? '—' })}
      {r.requestedAt && (
        <span title={formatDateTime(r.requestedAt)}> · {formatShortDate(r.requestedAt)}</span>
      )}
      {r.note && <span className="whitespace-pre-wrap"> · “{r.note}”</span>}
    </p>
  );
}

/** The three views of a case in review as shadcn tabs (Full case / Side by side / Changes only). */
export function ReviewModeTabs() {
  const t = useT();
  return (
    <TabsList aria-label={t('How to read the case')}>
      {REVIEW_MODES.map((m) => (
        <TabsTrigger key={m} value={m}>
          {m === 'full' ? t('Full case') : m === 'side' ? t('Side by side') : t('Changes only')}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}

/**
 * The case picked in the queue (board 4E, variant A): the whole case with what changed marked in
 * the text, three ways to read it, and the decisions pinned under it. Expand opens the reader.
 */
export function ReviewAside({
  testCase,
  fieldDefs,
  suiteName,
  canDecide,
  mode,
  onMode,
  onApprove,
  onSendBack,
  onExpand,
}: {
  testCase: TestCaseDTO;
  fieldDefs: FieldDef[];
  suiteName: string;
  canDecide: boolean;
  mode: ReviewMode;
  onMode: (mode: ReviewMode) => void;
  onApprove: () => void;
  onSendBack: () => void;
  onExpand: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const { query, was, diff } = useReviewDiff(testCase, fieldDefs, null);
  return (
    <Card
      className="sticky top-4 max-h-[calc(100dvh-2rem)] min-h-[420px] gap-0 py-0"
      aria-label={t('Selected case')}
    >
      <div className="flex flex-col gap-3 px-5 pt-5 pb-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-primary">
              <MonoId>{testCase.displayId}</MonoId> · {t('Version')} {testCase.version}
            </p>
            <h2 className="mt-1 text-lg font-semibold [overflow-wrap:anywhere]">
              {testCase.title}
            </h2>
          </div>
          <Button variant="outline" size="sm" onClick={onExpand}>
            <Maximize2 />
            {t('Expand')}
            <Kbd>E</Kbd>
          </Button>
        </div>
        <RequestLine testCase={testCase} />
      </div>
      <Tabs
        value={mode}
        onValueChange={(v) => onMode(v as ReviewMode)}
        className="min-h-0 flex-1 gap-0"
      >
        <div className="px-5 pb-3">
          <ReviewModeTabs />
        </div>
        <TabsContent value={mode} className="min-h-0 overflow-y-auto px-5 pb-4">
          <QueryState query={query}>
            <ReviewCaseBody
              testCase={testCase}
              suiteName={suiteName}
              diff={diff}
              was={was}
              mode={mode}
            />
          </QueryState>
        </TabsContent>
      </Tabs>
      <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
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
        <span className="flex-1" />
        <Button asChild variant="ghost" className="text-primary">
          <Link href={caseLink(projectId, testCase)}>
            <ExternalLink /> {t('Open in the library')}
          </Link>
        </Button>
      </div>
    </Card>
  );
}
