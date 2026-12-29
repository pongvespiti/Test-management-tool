'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/common/empty-state';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { TeamBoard } from './team-board';
import { TOUCH } from './team-grid';

/** Managers and leads: who holds which topic, how far they are, and who still needs one. */
export function TeamPage() {
  const t = useT();
  const { project, projectId, can } = useProject();
  if (!can('viewTeam')) {
    return (
      <>
        <PageHeader help="team" eyebrow={project.name} title="Team" />
        <EmptyState
          icon={<ShieldAlert className="size-6" strokeWidth={1.6} />}
          title={t('Only managers and leads can open this page')}
          description={t('Ask a lead of the project to change your role if you need it.')}
          action={
            <Button asChild className={TOUCH}>
              <Link href={routes.myWork(projectId)}>{t('Go to My work')}</Link>
            </Button>
          }
        />
      </>
    );
  }
  return <TeamBoard projectId={projectId} projectName={project.name} />;
}
