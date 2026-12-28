import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { RequireAuth } from '@/features/auth/require-auth';
import { ProjectScope } from '@/features/projects/project-scope';
import { OutboxProvider } from '@/features/runs/unsent/outbox-provider';
import { serverEnv } from '@/lib/env';

/** Signed-in area: session check → current project (from the URL) → app shell. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  // Read the settings at request time, not when the image is built.
  await connection();
  return (
    <RequireAuth>
      <OutboxProvider>
        <ProjectScope>
          <AppShell manualUrl={serverEnv.manualUrl}>{children}</AppShell>
        </ProjectScope>
      </OutboxProvider>
    </RequireAuth>
  );
}
