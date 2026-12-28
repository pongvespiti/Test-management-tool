import type { Metadata } from 'next';
import { ApprovalsPage } from '@/features/catalog/approvals/approvals-page';

export const metadata: Metadata = { title: 'Model data approvals' };

export default function Page() {
  return <ApprovalsPage />;
}
