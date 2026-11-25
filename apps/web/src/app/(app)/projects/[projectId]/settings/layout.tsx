import type { ReactNode } from 'react';
import { SettingsTabs } from '@/features/settings/settings-tabs';

/** Settings pages share one tab bar (General · Report templates · Integrations). */
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SettingsTabs />
      {children}
    </>
  );
}
