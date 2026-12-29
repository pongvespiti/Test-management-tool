'use client';

import type { UserRef } from '@tmt/shared';
import { useMemo } from 'react';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useAssignees } from '@/services/runs';

const NOBODY: UserRef[] = [];

/** Who may be chosen as a tester here: everybody assignable for a lead or manager, else oneself. */
export function useTesterChoices(projectId: number) {
  const { user } = useAuth();
  const { can } = useProject();
  const assignees = useAssignees(projectId);
  const mayChangeOthers = can('assignTopics');
  const all = assignees.data ?? NOBODY;
  const people = useMemo(
    () => (mayChangeOthers ? all : all.filter((u) => u.id === user?.id)),
    [all, mayChangeOthers, user?.id],
  );
  return { people, mayChangeOthers, isReady: assignees.data !== undefined };
}
