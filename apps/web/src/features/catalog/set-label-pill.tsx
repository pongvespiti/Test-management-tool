import type { CatalogSetLabel } from '@tmt/shared';
import { FlaskConical, PackageCheck, type LucideIcon } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { CATALOG_SET_LABEL_TONES } from '@/lib/status';

const ICONS: Record<CatalogSetLabel, LucideIcon> = { develop: FlaskConical, final: PackageCheck };

/** Develop or Final: colour, icon and word. */
export function SetLabelPill({ label }: { label: CatalogSetLabel }) {
  const Icon = ICONS[label];
  return (
    <StatusPill
      tone={CATALOG_SET_LABEL_TONES[label]}
      leftSection={<Icon aria-hidden className="size-3" />}
    >
      {CATALOG_SET_LABELS[label]}
    </StatusPill>
  );
}
