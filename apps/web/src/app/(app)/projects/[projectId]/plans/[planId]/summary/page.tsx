import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TopicSummaryPage } from '@/features/plans/topic-summary-page';

export const metadata: Metadata = { title: 'Summary report' };

export default function Page() {
  return (
    <Suspense>
      <TopicSummaryPage />
    </Suspense>
  );
}
