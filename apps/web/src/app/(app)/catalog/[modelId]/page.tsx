import type { Metadata } from 'next';
import { ModelPage } from '@/features/catalog/model-page';
import { toId } from '@/lib/forms';

export const metadata: Metadata = { title: 'AC model' };

export default async function Page({ params }: { params: Promise<{ modelId: string }> }) {
  const { modelId } = await params;
  return <ModelPage modelId={toId(modelId)} />;
}
