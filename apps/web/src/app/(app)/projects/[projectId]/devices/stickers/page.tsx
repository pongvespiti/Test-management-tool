import type { Metadata } from 'next';
import { DeviceStickersPage } from '@/features/devices/device-stickers-page';

export const metadata: Metadata = { title: 'Device QR stickers' };

export default function Page() {
  return <DeviceStickersPage />;
}
