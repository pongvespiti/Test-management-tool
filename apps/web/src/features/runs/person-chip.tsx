'use client';

import type { UserRef } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { UserAvatar } from '../collab/user-avatar';

/**
 * Avatar and name of the person who wrote or answers for the library case, so a tester knows
 * whom to ask. `…` while the case is loading, `—` when there is nobody (deleted case).
 */
export function PersonChip({
  user,
  loading,
}: {
  user: UserRef | null | undefined;
  loading: boolean;
}) {
  const t = useT();
  if (!user) return <span className="text-muted-foreground">{loading ? '…' : '—'}</span>;
  return (
    <span className="flex items-center gap-1.5" title={t('Ask this person if the case is unclear')}>
      <UserAvatar user={user} size={22} />
      <span className="min-w-0">{user.displayName}</span>
    </span>
  );
}
