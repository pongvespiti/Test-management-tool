'use client';

import { CloudOff, TriangleAlert } from 'lucide-react';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { CopyButton } from '@/components/common/copy-button';
import { confirmAction } from '@/components/common/confirm-host';
import { MonoId } from '@/components/common/mono-id';
import { ResultBadge } from '@/components/common/badges';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { translateNow, useT } from '@/lib/i18n';
import { pluralize } from '@/lib/format';
import type { BarMessage } from '../frame/message-line';
import { useRunUrlState } from '../use-run-url-state';
import { ConflictDialog } from './conflict-dialog';
import { useOutbox, useOutboxSnapshot } from './outbox-provider';
import type { UnsentResult } from './unsent-model';

const LINE =
  'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-warning/40 bg-warning/10 px-3 py-1.5 text-sm';

/** What was typed, as text to paste somewhere else. */
export const draftText = ({ displayId, draft }: UnsentResult): string =>
  [
    displayId,
    draft.status,
    draft.actualResult,
    draft.remark,
    ...draft.stepResults.map((s, i) => (s.actual ? `${i + 1}. ${s.actual}` : '')),
  ]
    .filter(Boolean)
    .join('\n');

const LINE_ACTIONS = 'h-7';

const ConflictChoiceContext = createContext<(runCaseId: number) => void>(() => undefined);

/**
 * The one window that asks which result to keep, for the whole page. It never opens over the case
 * in work: only for the case the person stayed on, or on request (the message line).
 */
export function ConflictHost({ runId, children }: { runId: number; children: ReactNode }) {
  const { entries } = useOutboxSnapshot();
  const { caseId } = useRunUrlState();
  const [chosen, setChosen] = useState<number | null>(null);
  const conflicts = entries.filter((e) => e.runId === runId && e.state === 'conflict');
  const open =
    conflicts.find((e) => e.runCaseId === chosen) ??
    conflicts.find((e) => e.stay && e.runCaseId === caseId) ??
    null;
  return (
    <ConflictChoiceContext.Provider value={setChosen}>
      {children}
      <ConflictDialog entry={open} onDone={() => setChosen(null)} />
    </ConflictChoiceContext.Provider>
  );
}

/** Results not saved yet, choices to make and results the server does not take, most urgent first. */
export function useUnsentMessages(runId: number): BarMessage[] {
  const t = useT();
  const outbox = useOutbox();
  const choose = useContext(ConflictChoiceContext);
  const { entries, unstored } = useOutboxSnapshot();
  const { update } = useRunUrlState();
  const ofRun = entries.filter((e) => e.runId === runId);
  const late = ofRun.filter((e) => (e.state === 'waiting' && e.failed) || e.state === 'auth');
  const conflicts = ofRun.filter((e) => e.state === 'conflict');
  const refused = ofRun.filter((e) => e.state === 'refused' || e.state === 'closed');
  const messages: BarMessage[] = [];

  if (unstored > 0) {
    messages.push({
      key: 'unstored',
      node: (
        <p role="alert" className={LINE}>
          {t('This computer could not keep the result. Do not close this page until it is saved.')}
        </p>
      ),
    });
  }
  if (conflicts.length > 0) {
    messages.push({
      key: 'conflict',
      node: (
        <div role="alert" className={LINE}>
          <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning" />
          <span className="min-w-0 flex-1 font-semibold">
            {t('Choose which result to keep: {results}', {
              results: pluralize(conflicts.length, 'result'),
            })}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={LINE_ACTIONS}
            onClick={() => choose(conflicts[0]!.runCaseId)}
          >
            {t('Choose')}
          </Button>
        </div>
      ),
    });
  }
  for (const e of refused) {
    messages.push({
      key: `refused-${e.runCaseId}`,
      node: (
        <div role="alert" className={LINE}>
          <TriangleAlert aria-hidden className="size-4 shrink-0 text-warning" />
          <span className="min-w-0 flex-1">
            <MonoId>{e.displayId}</MonoId>{' '}
            {t('cannot be saved. What you typed is still on this computer.')}
          </span>
          {e.state === 'refused' ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={LINE_ACTIONS}
              onClick={() => update({ caseId: e.runCaseId })}
            >
              {t('Open|menu')}
            </Button>
          ) : (
            <>
              <CopyButton value={draftText(e)} label={t('Copy what you typed')} />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={LINE_ACTIONS}
                onClick={() =>
                  confirmAction({
                    title: translateNow('Delete what you typed for {displayId}?', {
                      displayId: e.displayId,
                    }),
                    message: 'This cannot be undone.',
                    confirmLabel: 'Delete',
                    danger: true,
                    onConfirm: () => outbox.remove(e.runCaseId),
                  })
                }
              >
                {t('Delete')}
              </Button>
            </>
          )}
        </div>
      ),
    });
  }
  if (late.length > 0) {
    messages.push({
      key: 'late',
      node: (
        <div role="alert" className={LINE}>
          <CloudOff aria-hidden className="size-4 shrink-0 text-warning" />
          <span className="min-w-0 flex-1 font-semibold">
            {t('{results} not saved yet', { results: pluralize(late.length, 'result') })}
          </span>
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" size="sm" variant="ghost" className={LINE_ACTIONS}>
                {t('Show')}
              </Button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-[min(420px,90vw)]">
              <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto text-sm">
                {late.map((e) => (
                  <li key={e.runCaseId} className="flex items-center gap-2">
                    <MonoId>{e.displayId}</MonoId>
                    <ResultBadge status={e.draft.status} />
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {e.draft.actualResult}
                    </span>
                    <span className="text-warning">{t('Waiting to save')}</span>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={LINE_ACTIONS}
            onClick={() => outbox.flush(true)}
          >
            {t('Try again')}
          </Button>
        </div>
      ),
    });
  }
  return messages;
}
