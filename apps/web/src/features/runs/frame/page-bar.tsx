'use client';

import type { RunDTO } from '@tmt/shared';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { useUnsentMessages } from '../unsent/unsent-line';
import { JudgeBar } from './judge-bar';
import { MessageLine, type BarMessage } from './message-line';
import { useUndoOffer } from './undo-offer';

/**
 * The bar when the case panel has none of its own: a run that may only be read (with the reason),
 * a run waiting to be judged, or only the messages.
 */
export function PageBar({
  run,
  readOnly,
  judging,
  messages,
  onEditCase,
}: {
  run: RunDTO;
  /** Why results cannot be recorded here; null = they can. */
  readOnly: 'completed' | 'role' | null;
  judging: boolean;
  messages: BarMessage[];
  onEditCase: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const unsent = useUnsentMessages(run.id);
  const undo = useUndoOffer()?.current;
  if (!readOnly && !judging && unsent.length + messages.length === 0 && !undo) return null;
  return (
    <div className="flex flex-col gap-2">
      <MessageLine messages={[...unsent, ...messages]} />
      {readOnly && (
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <Lock aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <strong>{t('Read-only')}</strong>
          {readOnly === 'completed' ? (
            <span>
              {t('Test plan')}{' '}
              <Link
                href={routes.plan(projectId, run.planId)}
                className="font-mono text-primary hover:underline"
              >
                {run.planDocNo}
              </Link>{' '}
              {t(
                'is completed, so results of this run cannot be changed. A lead can reopen the plan.',
              )}
            </span>
          ) : (
            <span>{t('Your role does not record results.')}</span>
          )}
        </p>
      )}
      {judging && <JudgeBar run={run} onEditCase={onEditCase} />}
    </div>
  );
}
