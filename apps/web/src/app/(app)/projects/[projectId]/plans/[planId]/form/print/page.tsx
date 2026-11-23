import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TestPlanPrintPage } from '@/features/plans/test-plan-print';

export const metadata: Metadata = { title: 'Print test plan' };

export default function Page() {
  return (
    <Suspense>
      <TestPlanPrintPage />
    </Suspense>
  );
}
