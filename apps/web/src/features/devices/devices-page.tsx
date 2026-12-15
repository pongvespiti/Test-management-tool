'use client';

import type { DeviceDTO } from '@tmt/shared';
import { Plus, Smartphone } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { GroupByMenu } from '@/components/common/group-by-menu';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { ValueMenu, chipText } from '@/components/common/value-menu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DeviceLibraryPanel } from '@/features/settings/device-library-page';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { DEVICE_KIND_LABELS, DEVICE_STATUS_LABELS } from '@/lib/labels';
import { enumsOf, listParam } from '@/lib/url-lists';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useDeviceLibrary } from '@/services/device-library';
import { useDevices } from '@/services/devices';
import { useOptions } from '@/services/options';
import { DeviceForm } from './device-form';
import {
  activeQuickView,
  DEVICE_GROUPING_VALUES,
  DEVICE_GROUPINGS,
  DEVICE_SORT_COLUMNS,
  deviceFacets,
  deviceTotals,
  filterDevices,
  groupDevices,
  sortDevices,
  withQuickView,
  type DeviceFilters,
  type DeviceQuickView,
  type DeviceSort,
} from './device-list-model';
import { DeviceListTable } from './device-list-table';
import { DevicesHeader } from './devices-header';
import { AddModelDialog, LinkDeviceDialog } from './library-link-dialogs';
import { useDeviceActions } from './use-device-actions';

const GROUP_BY_KEY = 'tmt:devicesGroupBy';

/**
 * Route `/projects/[projectId]/devices`: tab "Lab devices" (the units, phones and routers of the
 * team and who holds them, board 4C) and tab "Library" (the device library tree).
 */
export function DevicesPage() {
  const [params] = useUrlSearchParams();
  return params.get('tab') === 'library' ? (
    <>
      <DevicesHeader tab="library" help="devices" />
      <DeviceLibraryPanel />
    </>
  ) : (
    <LabDevices />
  );
}

/** The sort in the address (`sort=status&dir=desc`); `null` = by name. */
function sortOf(sort: string | null, dir: string | null): DeviceSort | null {
  const by = DEVICE_SORT_COLUMNS.find((c) => c === sort);
  return by ? { by, dir: dir === 'desc' ? 'desc' : 'asc' } : null;
}

/** The physical devices of the lab and who holds them. */
function LabDevices() {
  const t = useT();
  const { projectId, can } = useProject();
  const { user } = useAuth();
  const options = useOptions().data;
  const library = useDeviceLibrary(projectId).data ?? { types: [], items: [] };
  const [linking, setLinking] = useState<DeviceDTO | null>(null);
  const [adding, setAdding] = useState<DeviceDTO | null>(null);
  const [params, setParams] = useUrlSearchParams();
  const [groupBy, setGroupBy] = useStoredChoice(GROUP_BY_KEY, DEVICE_GROUPING_VALUES, 'kind');
  const editor = useModalTarget<DeviceDTO | null>();
  const query = useDevices(projectId);
  const actions = useDeviceActions(projectId);
  const canWrite = can('writeDevices');

  const kindOrder = useMemo(() => options?.values.deviceKinds ?? [], [options]);
  const statusOrder = useMemo(() => options?.values.deviceStatuses ?? [], [options]);

  const set = (patch: Record<string, string | null>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      return next;
    });

  // Search filters instantly; the address follows after a short pause.
  const urlText = params.get('q') ?? '';
  const [text, setText] = useState(urlText);
  const [syncedText, setSyncedText] = useState(urlText);
  if (urlText !== syncedText) {
    setSyncedText(urlText);
    if (text.trim() !== urlText) setText(urlText);
  }
  const commitText = useDebouncedCallback((value: string) => set({ q: value.trim() || null }), 300);

  const kindParam = params.get('kind');
  const statusParam = params.get('status');
  const mineParam = params.get('mine');
  const sortParam = params.get('sort');
  const dirParam = params.get('dir');
  const userId = user?.id ?? null;
  const filters = useMemo<DeviceFilters>(
    () => ({
      text,
      kinds: enumsOf(kindOrder, kindParam),
      statuses: enumsOf(statusOrder, statusParam),
      heldBy: mineParam === 'true' ? userId : null,
    }),
    [text, kindOrder, kindParam, statusOrder, statusParam, mineParam, userId],
  );
  const sort = useMemo(() => sortOf(sortParam, dirParam), [sortParam, dirParam]);

  const all = useMemo(() => query.data ?? [], [query.data]);
  const visible = useMemo(() => filterDevices(all, filters), [all, filters]);
  const groups = useMemo(
    () =>
      groupDevices(sortDevices(visible, sort, statusOrder), groupBy, {
        kinds: kindOrder,
        statuses: statusOrder,
      }),
    [visible, sort, groupBy, kindOrder, statusOrder],
  );
  const facets = useMemo(() => deviceFacets(all, filters, userId), [all, filters, userId]);
  const totals = deviceTotals(all);
  const quick = activeQuickView(filters);
  const filtering =
    filters.text.trim() !== '' ||
    filters.kinds.length + filters.statuses.length > 0 ||
    filters.heldBy !== null;

  const apply = (next: DeviceFilters) =>
    set({
      kind: listParam(next.kinds),
      status: listParam(next.statuses),
      mine: next.heldBy === null ? null : 'true',
    });
  const clearFilters = () => {
    commitText.cancel();
    setText('');
    setParams((prev) => {
      const next = new URLSearchParams();
      for (const key of ['sort', 'dir', 'tab']) if (prev.get(key)) next.set(key, prev.get(key)!);
      return next;
    });
  };

  const fields: FilterField[] = [
    {
      id: 'kind',
      label: 'Kind',
      chip: chipText(filters.kinds.map((k) => DEVICE_KIND_LABELS[k])),
      onRemove: () => set({ kind: null }),
      menu: (
        <ValueMenu
          name="Kind"
          options={kindOrder.map((k) => ({
            value: k,
            label: DEVICE_KIND_LABELS[k],
            count: facets.kinds[k] ?? 0,
          }))}
          selected={filters.kinds}
          onChange={(v) => set({ kind: listParam(enumsOf(kindOrder, v.join(','))) })}
        />
      ),
    },
    {
      id: 'status',
      label: 'Status',
      // The "Available" pill stands for status = available, so it has no chip of its own.
      chip:
        quick === 'available'
          ? null
          : chipText(filters.statuses.map((s) => DEVICE_STATUS_LABELS[s])),
      onRemove: () => set({ status: null }),
      menu: (
        <ValueMenu
          name="Status"
          options={statusOrder.map((s) => ({
            value: s,
            label: DEVICE_STATUS_LABELS[s],
            count: facets.statuses[s] ?? 0,
          }))}
          selected={filters.statuses}
          onChange={(v) => set({ status: listParam(enumsOf(statusOrder, v.join(','))) })}
        />
      ),
    },
    {
      id: 'holder',
      label: 'Holder',
      // The "Held by me" pill stands for holder = me.
      chip: filters.heldBy !== null && quick !== 'mine' ? t('Me') : null,
      onRemove: () => set({ mine: null }),
      menu: (
        <ValueMenu
          name="Holder"
          single
          options={[{ value: 'me', label: t('Me'), count: facets.mine }]}
          selected={filters.heldBy === null ? [] : ['me']}
          onChange={([v]) => set({ mine: v ? 'true' : null })}
        />
      ),
    },
  ];

  const newButton = canWrite && (
    <Button onClick={() => editor.open(null)}>
      <Plus /> {t('New device')}
    </Button>
  );
  const meta =
    all.length > 0
      ? [
          totals.inUse > 0 && t('{count} in use', { count: totals.inUse }),
          totals.repair > 0 && t('{count} in repair', { count: totals.repair }),
        ]
          .filter(Boolean)
          .join(' · ') || undefined
      : undefined;

  return (
    <>
      <DevicesHeader tab="lab" help="devices" meta={meta} actions={newButton} />
      <Card className="gap-0 overflow-hidden py-0">
        <FilterBar
          search={
            <SearchInput
              aria-label={t('Search devices')}
              placeholder={t('Name, model, serial or holder')}
              value={text}
              onValueChange={(v) => {
                setText(v);
                commitText.run(v);
              }}
              onClear={() => {
                commitText.cancel();
                setText('');
                set({ q: null });
              }}
              className="max-w-[300px] min-w-0 flex-[1_1_240px]"
            />
          }
          quick={
            <QuickViews
              label="Quick views"
              active={quick}
              onSelect={(id) =>
                apply(withQuickView(filters, id as DeviceQuickView, user?.id ?? null))
              }
              views={[
                {
                  id: 'available',
                  label: 'Available',
                  count: all.filter((d) => d.status === 'available').length,
                },
                {
                  id: 'mine',
                  label: 'Held by me',
                  count: all.filter((d) => d.holder?.id === user?.id).length,
                },
              ]}
            />
          }
          filters={fields}
          onClearAll={clearFilters}
          view={
            <>
              {query.data && (
                <span className="text-[13px] text-muted-foreground">
                  {pluralize(visible.length, 'device')}
                </span>
              )}
              <GroupByMenu choices={DEVICE_GROUPINGS} value={groupBy} onChange={setGroupBy} />
            </>
          }
        />
        <div className="border-t">
          <QueryState query={query}>
            {all.length === 0 ? (
              <EmptyState
                icon={<Smartphone className="size-6" strokeWidth={1.6} />}
                title={t('No devices yet')}
                description={t(
                  'Register the units, phones and routers you test with. Anyone on the team can then see what is free and who has the rest.',
                )}
                action={newButton || undefined}
              />
            ) : visible.length === 0 ? (
              <EmptyState
                compact
                icon={<Smartphone className="size-6" strokeWidth={1.6} />}
                title={t('No devices match')}
                action={
                  filtering ? (
                    <Button variant="outline" onClick={clearFilters}>
                      {t('Clear filters')}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <DeviceListTable
                groups={groups}
                grouping={groupBy}
                sort={sort}
                onSort={(next) => set({ sort: next.by, dir: next.dir === 'desc' ? 'desc' : null })}
                actions={{
                  canWrite,
                  canDelete: can('deleteDevices'),
                  userId: user?.id ?? null,
                  canLink: library.items.length > 0,
                  onTake: (d) => void actions.take(d),
                  onReturn: (d) => void actions.giveBack(d),
                  onToggleRepair: (d) => void actions.toggleRepair(d),
                  onEdit: (d) => editor.open(d),
                  onLink: setLinking,
                  onDelete: actions.remove,
                }}
              />
            )}
          </QueryState>
        </div>
      </Card>
      {editor.opened && (
        <DeviceForm key={editor.key} device={editor.target} onClose={editor.close} />
      )}
      <LinkDeviceDialog
        library={library}
        device={linking}
        onClose={() => setLinking(null)}
        onAddModel={
          can('manageDimensions')
            ? (d) => {
                setLinking(null);
                setAdding(d);
              }
            : undefined
        }
        onLink={(itemId) => {
          const d = linking!;
          setLinking(null);
          void actions.link(d, itemId);
        }}
      />
      <AddModelDialog
        library={library}
        device={adding}
        onClose={() => setAdding(null)}
        onAdd={(next, itemId) => {
          const d = adding!;
          setAdding(null);
          void actions.addModel(d, next, itemId);
        }}
      />
    </>
  );
}
