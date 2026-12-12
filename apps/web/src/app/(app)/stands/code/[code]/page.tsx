import type { Metadata } from 'next';
import { StandMobilePage } from '@/features/stands/stand-mobile-page';

export const metadata: Metadata = { title: 'Test stand' };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <StandMobilePage code={decodeURIComponent(code)} />;
}
