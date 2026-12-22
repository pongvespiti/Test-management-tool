'use client';

import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useProjectById } from '@/services/projects';
import { isUnder, routes } from '@/lib/routes';
import { getLastProjectId, setLastProjectId } from '@/lib/storage';
import { ProjectProvider } from '@/providers/project-provider';

/** `projectId` route param → positive integer, `null` when absent, `NaN` when malformed. */
export function parseProjectId(raw: string | string[] | undefined): number | null {
  if (raw === undefined) return null;
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 0 ? n : Number.NaN;
}

function useRouteProjectId(): number | null {
  const params = useParams<{ projectId?: string }>();
  return parseProjectId(params?.projectId);
}

const noSubscription = () => () => {};

/**
 * The last opened project on the catalog pages, `null` anywhere else. Read only after mount: the
 * server cannot know it. Test stands keep their menu without a project.
 */
function useRememberedProjectId(): number | null {
  const onCatalog = isUnder(usePathname(), routes.catalog);
  const lastId = useSyncExternalStore(noSubscription, getLastProjectId, () => null);
  return onCatalog ? lastId : null;
}

const refused = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 403 || error.status === 404);

/**
 * Wraps the whole signed-in area: when the URL is inside `/projects/[projectId]`, the project is
 * loaded and provided to the app shell (sidebar, switcher) and the pages. The catalog is shared by
 * all projects and keeps the menu of the project the person came from; when that project is gone
 * or no longer theirs, the menu without a project shows instead, without a message.
 */
export function ProjectScope({ children }: { children: ReactNode }) {
  const routeId = useRouteProjectId();
  const rememberedId = useRememberedProjectId();
  const projectId = routeId ?? rememberedId;
  const valid = projectId !== null && !Number.isNaN(projectId);
  const project = useProjectById(valid ? projectId : null);
  // After a refused refetch the query still holds the old data.
  const forget = routeId === null && refused(project.error);

  useEffect(() => {
    if (forget) setLastProjectId(null);
  }, [forget]);

  return (
    <ProjectProvider project={valid && !forget ? (project.data ?? null) : null}>
      {children}
    </ProjectProvider>
  );
}

/** Content of `/projects/[projectId]/…`: spinner while loading, an error when not accessible. */
export function ProjectGate({ children }: { children: ReactNode }) {
  const t = useT();
  const projectId = useRouteProjectId();
  const valid = projectId !== null && !Number.isNaN(projectId);
  const project = useProjectById(valid ? projectId : null);

  useEffect(() => {
    if (project.data) setLastProjectId(project.data.id);
  }, [project.data]);

  useEffect(() => {
    if (refused(project.error)) setLastProjectId(null);
  }, [project.error]);

  if (!valid || project.isError) {
    return (
      <div className="flex max-w-[560px] flex-col gap-4">
        <ErrorAlert
          error={project.error ?? new ApiError(404, 'NOT_FOUND', 'This project does not exist.')}
          title={t('Project not available')}
        />
        <Button asChild variant="outline" className="w-fit">
          <Link href={routes.projects}>{t('Back to projects')}</Link>
        </Button>
      </div>
    );
  }

  if (!project.data) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }

  return <>{children}</>;
}
