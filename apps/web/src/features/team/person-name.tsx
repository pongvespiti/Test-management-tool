'use client';

import type { UserRef } from '@tmt/shared';
import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { CutText } from '@/components/common/cut-text';
import { UserAvatar } from '@/features/collab/user-avatar';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { TOUCH } from './team-grid';

/** A person in the panel or the table: a click shows their runs; the icon opens their My work. */
export function PersonName({
  projectId,
  user,
  releaseId,
  picked,
  title,
  onPick,
}: {
  projectId: number;
  user: UserRef;
  /** My work shows one release: passed on only when one is shown here. */
  releaseId: number | null;
  picked: boolean;
  /** What a click on the name does. */
  title?: string;
  onPick: () => void;
}) {
  const t = useT();
  return (
    <span className="relative flex min-w-0 items-center gap-1.5">
      <UserAvatar user={user} size={24} />
      <button
        type="button"
        aria-pressed={picked}
        onClick={onPick}
        title={title ?? t('Show only the topics of this person')}
        className={cn(
          'min-w-0 rounded px-1 text-left text-[13px] font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
          picked && 'bg-accent text-accent-foreground',
          TOUCH,
        )}
      >
        <CutText text={user.displayName} className="max-md:whitespace-normal" />
      </button>
      <Link
        href={routes.myWork(projectId, { user: user.id, release: releaseId })}
        aria-label={t('Open the work of {name}', { name: user.displayName })}
        title={t("Open this person's waiting cases and day / week summary")}
        className="flex-none rounded p-1 max-md:inline-flex max-md:size-10 max-md:items-center max-md:justify-center text-muted-foreground hover:text-foreground md:absolute md:right-0 md:bg-card md:opacity-0 md:group-hover/row:opacity-100 md:focus-visible:opacity-100"
      >
        <ExternalLink className="size-3.5" aria-hidden />
      </Link>
    </span>
  );
}
