import type { Metadata } from 'next';
import { FunctionSupportPage } from '@/features/catalog/function-support-page';

export const metadata: Metadata = { title: 'Function support' };

export default function Page() {
  return <FunctionSupportPage />;
}
