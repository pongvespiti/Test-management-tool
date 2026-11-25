import { redirect } from 'next/navigation';

/** The device library moved to Devices → Library. */
export default async function Page({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  redirect(`/projects/${projectId}/devices?tab=library`);
}
