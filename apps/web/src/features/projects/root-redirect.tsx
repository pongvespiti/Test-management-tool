'use client';

import type { ProjectDTO } from '@tmt/shared';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { FullPageSpinner } from '@/components/common/full-page';
import { useProjects } from '@/services/projects';
import { routes } from '@/lib/routes';
import { getLastProjectId } from '@/lib/storage';
import { useAuth } from '@/providers/auth-provider';

/**
 * Start page target: last visited project (if still open to the user), the only project, or the
 * list. `emptyPath` is for people without any project, who would find an empty list there.
 */
export function startPath(
  projects: readonly ProjectDTO[],
  lastProjectId: number | null,
  emptyPath: string = routes.projects,
): string {
  if (projects.length === 0) return emptyPath;
  const active = projects.filter((p) => !p.isArchived);
  const last = lastProjectId ? active.find((p) => p.id === lastProjectId) : undefined;
  const target = last ?? (active.length === 1 ? active[0] : undefined);
  return target ? routes.project(target.id) : routes.projects;
}

/** `/` → see {@link startPath}. */
export function RootRedirect() {
  const { me, isAdmin } = useAuth();
  const projects = useProjects();
  const router = useRouter();
  // Only when the server really answered "no projects", not when the request failed.
  const catalogFirst = projects.isSuccess && !isAdmin && !!me?.catalog.read;

  useEffect(() => {
    if (projects.isPending) return;
    const emptyPath = catalogFirst ? routes.catalog : routes.projects;
    router.replace(
      startPath(projects.data ?? [], getLastProjectId(), emptyPath),
    );
  }, [projects.isPending, projects.data, catalogFirst, router]);

  return <FullPageSpinner />;
}
