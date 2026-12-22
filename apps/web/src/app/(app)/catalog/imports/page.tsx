import type { Metadata } from 'next';
import { CatalogImportsPage } from '@/features/catalog/import/imports-page';

export const metadata: Metadata = { title: 'Past imports' };

export default function Page() {
  return <CatalogImportsPage />;
}
