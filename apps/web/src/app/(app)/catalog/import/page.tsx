import type { Metadata } from 'next';
import { CatalogImportPage } from '@/features/catalog/import/import-page';

export const metadata: Metadata = { title: 'Import from Excel' };

export default function Page() {
  return <CatalogImportPage />;
}
