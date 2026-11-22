import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PlanDetailPage } from '@/features/plans/plan-detail-page';

export const metadata: Metadata = { title: 'Summary report' };

export default function Page() {
  return (
    <Suspense>
      <PlanDetailPage view="summary" />
    </Suspense>
  );
}
