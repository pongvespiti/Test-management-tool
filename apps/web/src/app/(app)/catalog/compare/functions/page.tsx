import type { Metadata } from 'next';
import { CompareFunctionsPage } from '@/features/catalog/compare/compare-functions-page';

export const metadata: Metadata = { title: 'Compare functions' };

export default function Page() {
  return <CompareFunctionsPage />;
}
