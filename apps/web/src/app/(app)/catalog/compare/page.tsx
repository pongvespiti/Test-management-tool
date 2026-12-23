import type { Metadata } from 'next';
import { ComparePage } from '@/features/catalog/compare/compare-page';

export const metadata: Metadata = { title: 'Compare SW/EEPROM' };

export default function Page() {
  return <ComparePage />;
}
