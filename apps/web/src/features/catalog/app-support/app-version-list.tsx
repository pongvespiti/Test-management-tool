'use client';

import { compareAppVersions, type AppVersionDTO } from '@tmt/shared';
import { Fragment, useEffect, useRef, useState } from 'react';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { askToClose } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { AppVersionEditor } from './app-version-editor';
import { AppVersionRow, type VersionPanel } from './app-version-row';
import { RetireVersionQuestion } from './retire-version-question';
import type { TypedWork } from './use-typed-work';
import { useVersionActions } from './use-version-actions';

/** The one row with something open below it; `version` is as it was when it was opened. */
interface OpenRow {
  version: AppVersionDTO;
  panel: VersionPanel;
}

/** The names of the count columns wrap, so that the buttons fit at 1280 px. */
const COUNT_TH = cn(TH, 'whitespace-normal');

/** All versions, the newest first; retired ones in a closed group (picture 4c). */
export function AppVersionList({
  versions,
  canEdit,
  work,
  onWork,
}: {
  versions: readonly AppVersionDTO[];
  canEdit: boolean;
  /** The typed work of the editor in the list. */
  work: TypedWork;
  onWork: (work: TypedWork) => void;
}) {
  const t = useT();
  const actions = useVersionActions();
  const [retiredOpen, setRetiredOpen] = useState(false);
  const [open, setOpen] = useState<OpenRow | null>(null);
  const list = useRef<HTMLDivElement>(null);
  // What opens near the end of the box would else lie below its edge.
  const panelRow = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (open) panelRow.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  // A panel closes with the focus in it: back to the button that opened it. The list that comes
  // after a save may take that button away; then to what is left. In effects, because the buttons
  // of the open row are off until the draw.
  const closed = useRef<OpenRow | null>(null);
  const focusClosed = () => {
    const row = list.current?.querySelector(`[data-version="${closed.current?.version.id}"]`);
    const button =
      row?.querySelector<HTMLElement>(`[data-panel="${closed.current?.panel}"]`) ??
      row?.querySelector('button');
    (button ?? list.current)?.focus();
  };
  useEffect(() => {
    if (!open && closed.current) focusClosed();
  }, [open]);
  useEffect(() => {
    if (!closed.current) return;
    // Lost means on the page or the dialog around the list, not on something the person chose.
    if (document.activeElement?.contains(list.current)) focusClosed();
    closed.current = null;
  }, [versions]);
  const close = () => {
    closed.current = open;
    setOpen(null);
  };
  const show = (next: OpenRow) => {
    if (work.saving) return;
    if (work.changed) askToClose(() => setOpen(next));
    else setOpen(next);
  };

  // The row that is being edited stays where it is, whatever somebody else did to it meanwhile.
  const kept = open && !versions.some((v) => v.id === open.version.id) ? [open.version] : [];
  const rows = [...versions, ...kept].toSorted((a, b) => compareAppVersions(b, a));
  const inUse = rows.filter((v) => !v.retired || v.id === open?.version.id);
  const retired = rows.filter((v) => v.retired && v.id !== open?.version.id);
  const columns = canEdit ? 8 : 7;

  const panelOf = (version: AppVersionDTO, panel: VersionPanel) =>
    panel === 'retire' ? (
      <RetireVersionQuestion
        version={version}
        busy={actions.retiring}
        onCancel={close}
        onRetire={() => void actions.retire(version).then(close)}
      />
    ) : (
      <AppVersionEditor
        version={version}
        release={panel === 'release'}
        onWork={onWork}
        onClose={close}
      />
    );
  const row = (version: AppVersionDTO, panelOpen = false) => (
    <AppVersionRow
      version={version}
      canEdit={canEdit}
      panelOpen={panelOpen}
      onOpen={(panel) => show({ version, panel })}
      onRestore={() => void actions.restore(version)}
      onDelete={() => actions.remove(version)}
    />
  );

  return (
    <div
      ref={list}
      tabIndex={-1}
      role="group"
      aria-label={t('App versions')}
      className="outline-none"
    >
      <Table>
        <TableHeader>
          <TableRow className={HEAD_ROW}>
            <TableHead className={TH}>{t('Version')}</TableHead>
            <TableHead className={TH}>{t('Planned release')}</TableHead>
            <TableHead className={TH}>{t('Released|column')}</TableHead>
            <TableHead className={COUNT_TH}>{t('Models planned')}</TableHead>
            <TableHead className={COUNT_TH}>{t('Supported since|column')}</TableHead>
            <TableHead className={COUNT_TH}>{t('Server features start')}</TableHead>
            <TableHead className={TH}>{t('Note')}</TableHead>
            {canEdit && (
              <TableHead className={TH}>
                <span className="sr-only">{t('Actions')}</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {inUse.map((version) => {
            const panel = open?.version.id === version.id ? open.panel : null;
            return (
              <Fragment key={version.id}>
                {row(version, panel !== null)}
                {panel && (
                  <TableRow ref={panelRow} className="bg-muted/60 hover:bg-muted/60">
                    <TableCell colSpan={columns} className="p-4 whitespace-normal">
                      {/* A new key: "Mark as released" after "Edit" starts afresh. */}
                      <Fragment key={panel}>{panelOf(version, panel)}</Fragment>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
          {retired.length > 0 && (
            <GroupHeaderRow
              name={t('Retired')}
              count={retired.length}
              open={retiredOpen}
              onToggle={() => setRetiredOpen((v) => !v)}
              columns={columns}
            />
          )}
          {retiredOpen &&
            retired.map((version) => <Fragment key={version.id}>{row(version)}</Fragment>)}
        </TableBody>
      </Table>
    </div>
  );
}
