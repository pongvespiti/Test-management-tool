'use client';

import type { DefectStatus, ReleaseDTO, ReleaseSummaryDTO } from '@tmt/shared';
import { ChevronDown, Download, Printer } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ValueMenu } from '@/components/common/value-menu';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import { DEFECT_STATUS_LABELS } from '@/lib/labels';
import { formatDay } from './report-format';

/** Button that opens a tick list (Builds, Not counted). */
function MenuButton({
  label,
  disabled,
  children,
}: {
  label: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-10 bg-card font-medium" disabled={disabled}>
          {label}
          <ChevronDown aria-hidden className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        {children}
      </PopoverContent>
    </Popover>
  );
}

/** Release, builds and "not counted" statuses of the summary, plus Print / PDF and Excel. */
export function ReleaseSummaryToolbar({
  releases,
  releaseId,
  onRelease,
  data,
  statuses,
  onBuilds,
  onNotCounted,
  onExcel,
  exporting,
  canExport,
}: {
  releases: readonly ReleaseDTO[];
  releaseId: number | null;
  onRelease: (id: number) => void;
  data: ReleaseSummaryDTO | undefined;
  /** Defect statuses that can be left out (GET /options); undefined while loading. */
  statuses: readonly DefectStatus[] | undefined;
  onBuilds: (ids: number[]) => void;
  onNotCounted: (statuses: DefectStatus[]) => void;
  onExcel: () => void;
  exporting: boolean;
  canExport: boolean;
}) {
  const t = useT();
  const builds = data?.builds ?? [];
  const selected = data?.selectedBuildIds ?? [];
  const buildsLabel =
    selected.length === 0
      ? t('Builds: All {count}', { count: builds.length })
      : t('Builds: {shown} of {count}', { shown: selected.length, count: builds.length });
  const notCounted = data?.notCounted ?? [];
  const notCountedLabel =
    notCounted.length === 0
      ? t('Not counted: none')
      : `${t('Not counted')}: ${notCounted.map((s) => DEFECT_STATUS_LABELS[s]).join(', ')} (${notCounted.length})`;

  return (
    <div
      role="group"
      aria-label={t('Report scope')}
      className="no-print my-5 flex flex-wrap items-center gap-3"
    >
      <Select
        value={releaseId === null ? undefined : String(releaseId)}
        onValueChange={(v) => onRelease(Number(v))}
        disabled={releases.length === 0}
      >
        <SelectTrigger aria-label={t('Release')} className="h-10 w-[260px] bg-card">
          <SelectValue placeholder={t('No releases')} />
        </SelectTrigger>
        <SelectContent>
          {releases.map((r) => (
            <SelectItem key={r.id} value={String(r.id)}>
              {t('Release {name}', { name: r.name })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <MenuButton label={buildsLabel} disabled={!data || builds.length === 0}>
        <ValueMenu
          name="Builds"
          options={builds.map((b) => ({
            value: String(b.id),
            label: b.builtDate ? `${b.name} · ${formatDay(b.builtDate)}` : b.name,
          }))}
          selected={selected.map(String)}
          onChange={(v) => onBuilds(v.map(Number))}
        />
      </MenuButton>
      <MenuButton label={notCountedLabel} disabled={!data || !statuses}>
        <ValueMenu
          name="Not counted"
          options={(statuses ?? []).map((s) => ({ value: s, label: DEFECT_STATUS_LABELS[s] }))}
          selected={notCounted}
          onChange={(v) => onNotCounted(v as DefectStatus[])}
        />
      </MenuButton>
      <div className="ml-auto flex gap-2">
        <Button variant="outline" className="h-10 bg-card" onClick={() => window.print()}>
          <Printer />
          {t('Print / PDF')}
        </Button>
        {canExport && (
          <Button
            variant="outline"
            className="h-10 bg-card"
            loading={exporting}
            disabled={!data}
            onClick={onExcel}
          >
            {!exporting && <Download />}
            {t('Excel')}
          </Button>
        )}
      </div>
    </div>
  );
}
