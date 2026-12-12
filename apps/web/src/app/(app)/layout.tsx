import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAuth } from '@/features/auth/require-auth';
import { ProjectScope } from '@/features/projects/project-scope';
import { serverEnv } from '@/lib/env';

/** Signed-in area: session check → current project (from the URL) → app shell. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  // Read the settings at request time, not when the image is built.
  await connection();
  return (
    <RequireAuth>
      <ProjectScope>
        <AppShell manualUrl={serverEnv.manualUrl}>{children}</AppShell>
      </ProjectScope>
    </RequireAuth>
  );
}
