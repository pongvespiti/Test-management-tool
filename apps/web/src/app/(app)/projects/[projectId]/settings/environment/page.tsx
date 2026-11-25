import type { Metadata } from 'next';
import { DeviceLibraryPage } from '@/features/settings/device-library-page';

export const metadata: Metadata = { title: 'Device library' };

export default function Page() {
  return <DeviceLibraryPage />;
}
