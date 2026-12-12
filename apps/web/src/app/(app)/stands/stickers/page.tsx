import type { Metadata } from 'next';
import { StandStickersPage } from '@/features/stands/stand-stickers-page';

export const metadata: Metadata = { title: 'Stand QR stickers' };

export default function Page() {
  return <StandStickersPage />;
}
