'use client';

import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import { X } from 'lucide-react';
import { CaseTypeBadge, ResultBadge } from '@/components/common/badges';
import { CasePriorityLabel } from '@/components/common/case-priority-label';
import { CopyButton } from '@/components/common/copy-button';
import { IconButton } from '@/components/common/icon-button';
import { MonoId } from '@/components/common/mono-id';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/lib/i18n';
import { PATH_SEP } from './run-cases';

/** "Suite › Section › Sub section" of the case (just the suite when it sits in no section). */
export function casePath(rc: RunCaseDTO, run: RunDTO): string {
  return [run.suite.name, ...rc.sectionPath].join(PATH_SEP);
}

/**
 * Top of the case panel: id, type, priority and where the case lives, the copy-link button, then
 * the title with the result saved on the case.
 */
export function CaseHeader({
  rc,
  run,
  link,
  onClose,
}: {
  rc: RunCaseDTO;
  run: RunDTO;
  /** Address that opens this case in this run. */
  link: string;
  /** Present when the panel is a side sheet. */
  onClose?: () => void;
}) {
  const t = useT();
  return (
    <header className="flex flex-col gap-1.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <MonoId className="text-sm text-primary">{rc.displayId}</MonoId>
          <CaseTypeBadge type={rc.caseType} />
          {rc.code && (
            <Badge variant="outline" className="font-mono">
              {rc.code}
            </Badge>
          )}
          <CasePriorityLabel priority={rc.priority} />
          <span className="text-muted-foreground">·</span>
          <span className="min-w-0 text-muted-foreground [overflow-wrap:anywhere]">
            {casePath(rc, run)}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <CopyButton value={link} label={t('Copy link to this case')} />
          {onClose && (
            <IconButton label={t('Close case')} onClick={onClose}>
              <X />
            </IconButton>
          )}
        </div>
      </div>
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 text-xl leading-7 font-semibold [overflow-wrap:anywhere]">
          {rc.title}
        </h2>
        <p className="m-0 flex shrink-0 items-center gap-2 pt-1 text-sm text-muted-foreground">
          {t('Saved result')}
          <ResultBadge status={rc.status} />
        </p>
      </div>
    </header>
  );
}
