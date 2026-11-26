import '@fontsource-variable/inter';
import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/500.css';
import '@fontsource/ibm-plex-sans-thai/600.css';
import '@fontsource/ibm-plex-sans-thai/700.css';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { AppProviders } from '@/providers/app-providers';

export const metadata: Metadata = {
  title: { default: 'TMT — Test Management', template: '%s · TMT' },
  description: 'Test case library, test runs, defects and reports',
  icons: { icon: '/favicon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#2457d6',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
