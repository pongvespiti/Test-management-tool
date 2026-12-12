import type { Metadata } from 'next';
import { DeviceMobilePage } from '@/features/devices/device-mobile-page';

export const metadata: Metadata = { title: 'Device' };

export default async function Page({ params }: { params: Promise<{ deviceId: string }> }) {
  const { deviceId } = await params;
  return <DeviceMobilePage deviceId={Number(deviceId)} />;
}
