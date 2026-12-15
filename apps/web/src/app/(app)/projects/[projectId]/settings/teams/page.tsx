import type { Metadata } from 'next';
import { DefectTeamsPage } from '@/features/settings/defect-teams-page';

export const metadata: Metadata = { title: 'Fixing teams' };

export default function Page() {
  return <DefectTeamsPage />;
}
