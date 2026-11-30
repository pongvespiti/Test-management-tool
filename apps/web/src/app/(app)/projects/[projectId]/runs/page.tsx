import type { Metadata } from 'next';
import { ProjectRunsPage } from '@/features/runs/project-runs-page';

export const metadata: Metadata = { title: 'Test runs' };

export default function Page() {
  return <ProjectRunsPage />;
}
