'use client';

import type { TestCaseDTO, UserRef } from '@tmt/shared';
import { CaseTypeBadge } from '@/components/common/badges';
import { TagList } from '@/components/common/tag-list';
import { UserAvatar } from '@/features/collab/user-avatar';
import { cn } from '@/lib/utils';
import { NATURAL_ATTRIBUTE } from './use-natural-widths';

/** Tighter side padding than other tables: the list shares the page with the Sections panel. */
export const CELL = 'px-2';
export const SELECT_CELL = 'w-9 pl-3.5';

/** The case type in its column; it tells the widths how much room that needs. */
export function CaseType({ type }: { type: string }) {
  return (
    <span className="inline-flex" {...{ [NATURAL_ATTRIBUTE]: 'type' }}>
      <CaseTypeBadge type={type} />
    </span>
  );
}

/** Avatar with the name beside it while the column has room for one; the avatar tells it anyway. */
export function CaseOwner({ owner }: { owner: UserRef | null }) {
  if (!owner) return <span className="text-sm text-muted-foreground">—</span>;
  return (
    <div className="lg:@container">
      <span className="flex min-w-0 items-center gap-1.5 text-sm" title={owner.displayName}>
        <UserAvatar user={owner} size={22} />
        <span className="min-w-0 flex-1 lg:hidden lg:@min-[84px]:block">
          <span className="line-clamp-2">{owner.displayName}</span>
        </span>
      </span>
    </div>
  );
}

/** Title with the section path, the type (only `withType`, and when it is not Normal) and the tags. */
export function CaseTitle({
  testCase: c,
  showSection,
  withType,
  wrapTags,
  lines,
}: {
  testCase: TestCaseDTO;
  showSection: boolean;
  withType: boolean;
  wrapTags: boolean;
  /** Most lines of the title; `null` = all of it (a width the person has set). */
  lines: 2 | 3 | null;
}) {
  const path = showSection ? c.sectionPath.join(' › ') : '';
  const type = withType && c.caseType !== 'Normal';
  return (
    <>
      <p
        className={cn(
          'text-sm font-medium lg:[overflow-wrap:anywhere]',
          lines === 2 && 'line-clamp-2',
          lines === 3 && 'line-clamp-3',
        )}
        title={c.title}
      >
        {c.title}
      </p>
      {(path || type || c.tags.length > 0) && (
        <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          {path && (
            <span className="min-w-0 truncate text-xs text-muted-foreground" title={path}>
              {path}
            </span>
          )}
          {type && <CaseTypeBadge type={c.caseType} />}
          <TagList tags={c.tags} max={3} wrap={wrapTags} />
        </div>
      )}
    </>
  );
}
