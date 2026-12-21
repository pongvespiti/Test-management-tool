'use client';

import type { DeviceDTO } from '@tmt/shared';
import { DeviceStatusBadge } from '@/components/common/badges';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import { RowMenu } from '@/components/common/row-menu';
import { SortableHead } from '@/components/common/sortable-head';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useFoldedGroups } from '@/hooks/use-folded-groups';
import { formatRelative } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { DEVICE_KIND_LABELS, DEVICE_STATUS_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { UserAvatar } from '../collab/user-avatar';
import type { DeviceGroup, DeviceGrouping, DeviceSort } from './device-list-model';

const COLUMNS = 6;

/** What a person may do to the devices of the list (permissions are decided by the page). */
export interface DeviceRowActions {
  canWrite: boolean;
  canDelete: boolean;
  /** The signed-in user, to offer "Return" on their own devices. */
  userId: number | null;
  /** The library has models, so a device outside it can be linked. */
  canLink: boolean;
  onTake: (device: DeviceDTO) => void;
  onReturn: (device: DeviceDTO) => void;
  onToggleRepair: (device: DeviceDTO) => void;
  onEdit: (device: DeviceDTO) => void;
  onLink: (device: DeviceDTO) => void;
  onDelete: (device: DeviceDTO) => void;
}

/**
 * Lab devices list (board 4C): sortable Device / Status / Holder titles, a header row per group
 * (fold with the chevron), a Take button on free devices and a "⋯" menu on every row.
 */
export function DeviceListTable({
  groups,
  grouping,
  sort,
  onSort,
  actions,
}: {
  groups: DeviceGroup[];
  grouping: DeviceGrouping;
  sort: DeviceSort | null;
  onSort: (next: DeviceSort) => void;
  actions: DeviceRowActions;
}) {
  const t = useT();
  const folding = useFoldedGroups();
  const grouped = grouping !== 'none';
  return (
    <Table className="min-w-[860px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <SortableHead
            id="name"
            sort={sort}
            onSort={onSort}
            name={t('Device')}
            className={cn(TH, 'min-w-[280px] pl-5')}
          >
            {t('Device')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-[150px]')}>{t('OS / firmware')}</TableHead>
          <SortableHead
            id="status"
            sort={sort}
            onSort={onSort}
            name={t('Status')}
            className={cn(TH, 'w-[130px]')}
          >
            {t('Status')}
          </SortableHead>
          <SortableHead
            id="holder"
            sort={sort}
            onSort={onSort}
            name={t('Holder')}
            className={cn(TH, 'w-[190px]')}
          >
            {t('Holder')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-[120px]')}>{t('Since')}</TableHead>
          <TableHead className={cn(TH, 'w-[130px] pr-3')}>
            <span className="sr-only">{t('Actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((g) => {
          const open = !grouped || folding.isOpen(g.key);
          return [
            grouped && (
              <GroupHeaderRow
                key={`group-${g.key}`}
                name={groupName(grouping, g.key)}
                count={g.devices.length}
                open={open}
                onToggle={() => folding.toggle(g.key)}
                columns={COLUMNS}
              />
            ),
            ...(open
              ? g.devices.map((d) => (
                  <DeviceRow
                    key={d.id}
                    device={d}
                    showKind={grouping !== 'kind'}
                    actions={actions}
                  />
                ))
              : []),
          ];
        })}
      </TableBody>
    </Table>
  );
}

function groupName(grouping: DeviceGrouping, key: string): string {
  const kind = DEVICE_KIND_LABELS[key as keyof typeof DEVICE_KIND_LABELS];
  const status = DEVICE_STATUS_LABELS[key as keyof typeof DEVICE_STATUS_LABELS];
  return (grouping === 'kind' ? kind : status) ?? key;
}

function DeviceRow({
  device: d,
  showKind,
  actions,
}: {
  device: DeviceDTO;
  /** The kind is not in the group header, so the second line tells it. */
  showKind: boolean;
  actions: DeviceRowActions;
}) {
  const t = useT();
  const facts = [
    showKind ? DEVICE_KIND_LABELS[d.kind] : null,
    d.modelPath ?? d.model,
    d.serial,
  ].filter((v): v is string => Boolean(v));
  const mineNow = d.holder !== null && d.holder.id === actions.userId;
  return (
    <TableRow>
      <TableCell className="py-3 pl-5 align-top whitespace-normal">
        <span className="block text-sm font-semibold">{d.name}</span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {facts.map((fact, i) => (
            <span key={fact} className="font-mono">
              {i > 0 && <span aria-hidden> · </span>}
              {fact}
            </span>
          ))}
          {!d.libraryItemId && (
            <>
              <Badge variant="outline" className="text-[11px]">
                {t('Not in the library')}
              </Badge>
              {actions.canWrite && actions.canLink && (
                <Button
                  size="sm"
                  variant="link"
                  className="h-5 px-1 text-xs"
                  aria-label={t('Link {name} to…', { name: d.name })}
                  onClick={() => actions.onLink(d)}
                >
                  {t('Link…')}
                </Button>
              )}
            </>
          )}
        </span>
        {d.note && <span className="block text-xs text-muted-foreground">{d.note}</span>}
      </TableCell>
      <TableCell className="py-3 align-top text-sm">{d.osVersion ?? '—'}</TableCell>
      <TableCell className="py-3 align-top">
        <DeviceStatusBadge status={d.status} />
      </TableCell>
      <TableCell className="py-3 align-top text-sm">
        {d.holder ? (
          <span className="flex items-center gap-2">
            <UserAvatar user={d.holder} size={22} />
            <span className="truncate">{d.holder.displayName}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="py-3 align-top text-xs whitespace-nowrap text-muted-foreground">
        {d.heldSince ? formatRelative(d.heldSince) : '—'}
      </TableCell>
      <TableCell className="py-2 pr-3 align-top">
        <div className="flex items-center justify-end gap-1">
          {actions.canWrite && d.status === 'available' && (
            <Button
              size="sm"
              aria-label={t('Take {name}', { name: d.name })}
              onClick={() => actions.onTake(d)}
            >
              {t('Take')}
            </Button>
          )}
          <RowMenu
            name={d.name}
            items={[
              {
                label: 'Take',
                visible: actions.canWrite && d.status === 'available',
                onSelect: () => actions.onTake(d),
              },
              {
                label: 'Return',
                visible:
                  actions.canWrite && d.status === 'in_use' && (mineNow || actions.canDelete),
                onSelect: () => actions.onReturn(d),
              },
              {
                label: d.status === 'repair' ? 'Back from repair' : 'Send to repair',
                visible: actions.canWrite && d.status !== 'in_use',
                onSelect: () => actions.onToggleRepair(d),
              },
              { label: 'Edit', visible: actions.canWrite, onSelect: () => actions.onEdit(d) },
              {
                label: 'Delete',
                visible: actions.canWrite && actions.canDelete,
                destructive: true,
                onSelect: () => actions.onDelete(d),
              },
            ]}
          />
        </div>
      </TableCell>
    </TableRow>
  );
}
