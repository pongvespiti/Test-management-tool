import type { Metadata } from 'next';
import { CaseSetsPage } from '@/features/case-sets/case-sets-page';

export const metadata: Metadata = { title: 'Case sets' };

export default function Page() {
  return <CaseSetsPage />;
}
