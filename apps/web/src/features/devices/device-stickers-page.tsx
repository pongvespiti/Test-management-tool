'use client';

import { DEVICE_KIND_LABELS } from '@tmt/shared';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { QrStickerSheet } from '@/components/common/qr-sticker-sheet';
import { usePublicUrl } from '@/hooks/use-public-url';
import { routes } from '@/lib/routes';
import { useDevices } from '@/services/devices';
import { useProject } from '@/providers/project-provider';

/** Route `/projects/[projectId]/devices/stickers`: QR stickers for the lab devices of the project. */
export function DeviceStickersPage() {
  const { project, projectId } = useProject();
  const devices = useDevices(projectId);
  const url = usePublicUrl();
  return (
    <>
      <PageHeader
        eyebrow={project.name}
        title="QR stickers for devices"
        subtitle="Stick one on each unit, phone or router; scanning it shows who holds it and lets you take or return it."
      />
      <QueryState query={devices}>
        <QrStickerSheet
          printLabel="Print stickers"
          stickers={(devices.data ?? []).map((d) => ({
            id: d.id,
            title: d.name,
            subtitle: d.model ?? DEVICE_KIND_LABELS[d.kind],
            url: url(routes.device(projectId, d.id)),
          }))}
        />
      </QueryState>
    </>
  );
}
