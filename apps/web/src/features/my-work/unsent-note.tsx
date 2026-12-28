'use client';

import { CloudOff } from 'lucide-react';
import Link from 'next/link';
import { MonoId } from '@/components/common/mono-id';
import { isUnsent, useOutboxSnapshot } from '@/features/runs/unsent/outbox-provider';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';

/** Results of this person that the server does not have yet, with a way back to each case. */
export function UnsentNote() {
  const t = useT();
  const entries = useOutboxSnapshot().entries.filter((e) => e.state !== 'held');
  const waiting = entries.filter((e) => e.failed || !isUnsent(e) || e.state === 'conflict');
  if (waiting.length === 0) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm"
    >
      <CloudOff aria-hidden className="size-4 shrink-0 text-warning" />
      <span className="font-semibold">
        {t('{results} not saved yet', { results: pluralize(waiting.length, 'result') })}
      </span>
      {waiting.map((e) => (
        <Link
          key={e.runCaseId}
          className="underline"
          href={routes.run(e.projectId, e.runId, { case: e.runCaseId })}
        >
          <MonoId>{e.displayId}</MonoId>
        </Link>
      ))}
    </div>
  );
}
