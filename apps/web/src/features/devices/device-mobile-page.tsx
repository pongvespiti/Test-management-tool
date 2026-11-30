'use client';

import { DEVICE_KIND_LABELS } from '@/lib/labels';
import { Smartphone } from 'lucide-react';
import Link from 'next/link';
import { DeviceStatusBadge } from '@/components/common/badges';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { formatRelative } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useCheckOutDevice, useDevice, useReturnDevice } from '@/services/devices';

/**
 * Route `/projects/[projectId]/devices/[deviceId]`: the page a device's QR sticker opens on a
 * phone — what the device is, who holds it, and a big Take / Return button.
 */
export function DeviceMobilePage({ deviceId }: { deviceId: number }) {
  const t = useT();
  const { projectId, can } = useProject();
  const { user } = useAuth();
  const query = useDevice(projectId, deviceId);
  const checkOut = useCheckOutDevice(projectId);
  const giveBack = useReturnDevice(projectId);
  const d = query.data;
  const canWrite = can('writeDevices');

  const run = async (action: () => Promise<unknown>, done: string, failed: string) => {
    try {
      await action();
      notifySuccess(done);
      await query.refetch();
    } catch (err) {
      notifyError(err, failed);
    }
  };

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <QueryState query={query}>
        {d && (
          <>
            <header className="flex flex-col gap-1">
              <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground uppercase">
                <Smartphone className="size-3.5" /> {DEVICE_KIND_LABELS[d.kind]}
              </p>
              <h1 className="text-2xl font-semibold">{d.name}</h1>
              <p className="text-lg">{d.modelPath ?? d.model ?? '—'}</p>
              <div className="mt-1 flex items-center gap-2">
                <DeviceStatusBadge status={d.status} />
                {d.holder && (
                  <span className="text-sm">
                    {d.holder.displayName}
                    {d.heldSince && (
                      <span className="text-muted-foreground">
                        {' '}
                        {t('· since')} {formatRelative(d.heldSince)}
                      </span>
                    )}
                  </span>
                )}
              </div>
            </header>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border bg-card px-3 py-2 text-sm">
              <dt className="text-muted-foreground">{t('OS / firmware')}</dt>
              <dd>{d.osVersion ?? '—'}</dd>
              <dt className="text-muted-foreground">{t('Serial')}</dt>
              <dd className="font-mono">{d.serial ?? '—'}</dd>
              {d.note && (
                <>
                  <dt className="text-muted-foreground">{t('Note')}</dt>
                  <dd>{d.note}</dd>
                </>
              )}
            </dl>

            {canWrite && d.status === 'available' && (
              <Button
                size="lg"
                loading={checkOut.isPending}
                onClick={() =>
                  void run(
                    () => checkOut.mutateAsync(d.id),
                    `You have ${d.name}.`,
                    'Could not take the device',
                  )
                }
              >
                {t('Take this device')}
              </Button>
            )}
            {canWrite &&
              d.status === 'in_use' &&
              (d.holder?.id === user?.id || can('deleteDevices')) && (
                <Button
                  size="lg"
                  variant="outline"
                  loading={giveBack.isPending}
                  onClick={() =>
                    void run(
                      () => giveBack.mutateAsync(d.id),
                      `${d.name} returned.`,
                      'Could not return the device',
                    )
                  }
                >
                  {t('Return this device')}
                </Button>
              )}
            <Button asChild variant="ghost">
              <Link href={routes.devices(projectId)}>{t('All devices')}</Link>
            </Button>
          </>
        )}
      </QueryState>
    </div>
  );
}
