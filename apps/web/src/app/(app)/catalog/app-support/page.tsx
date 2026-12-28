import type { Metadata } from 'next';
import { AppBoardPage } from '@/features/catalog/app-support/board/app-board-page';

export const metadata: Metadata = { title: 'App support plan' };

export default function Page() {
  return <AppBoardPage />;
}
