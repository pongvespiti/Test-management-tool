import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PlanDetailPage } from '@/features/plans/plan-detail-page';

export const metadata: Metadata = { title: 'Test plan form' };

export default function Page() {
  return (
    <Suspense>
      <PlanDetailPage view="form" />
    </Suspense>
  );
}
