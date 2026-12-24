'use client';

import {
  shownDeviceTable,
  type AttachmentDTO,
  type DeviceTable,
  type TestPlanDocDTO,
  type TestPlanItemDTO,
} from '@tmt/shared';
import { ImagePlus, RotateCcw, Table2, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DeviceTableEditor } from './device-table-editor';
import { DeviceTableView } from './device-table-view';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { translateNow, useT } from '@/lib/i18n';
import { attachmentUrl, useDeleteAttachment, useUploadAttachment } from '@/services/collab';
import { useOptions } from '@/services/options';
import { useEditTestPlan, useTestPlan } from '@/services/test-plan';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { draftOf, rebaseDraft, sameDraft, type Draft } from './test-plan-row-draft';

const GENERATED = '__generated__';

/** Edits one sub-topic row: every text, grey, linked suites and the pictures of two cells. */
export function TestPlanRowDialog({
  row,
  suites,
  planId,
  onClose,
  onChanged,
}: {
  row: TestPlanItemDTO | null;
  suites: TestPlanDocDTO['suites'];
  planId: number;
  onClose: () => void;
  onChanged: (doc: TestPlanDocDTO) => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const edit = useEditTestPlan(projectId, planId);
  const results = useOptions().data?.testPlanResults;
  const id = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  /** The row the draft was made from; saving a table or picture brings it back anew. */
  const [shown, setShown] = useState<TestPlanItemDTO | null>(null);
  const [editingTable, setEditingTable] = useState(false);
  if (row !== shown) {
    setShown(row);
    if (!row) setDraft(null);
    else if (draft && shown?.id === row.id)
      setDraft(rebaseDraft(draft, draftOf(shown), draftOf(row)));
    else setDraft(draftOf(row));
  }
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  /** Closes the table editor with the row, so that the next row does not open in it. */
  const close = () => {
    setEditingTable(false);
    onClose();
  };
  const requestClose = useCloseGuard({
    changed: row !== null && draft !== null && !sameDraft(draft, draftOf(row)),
    saving: edit.isPending,
    onClose: close,
  });

  const submit = async () => {
    if (!row || !draft) return;
    try {
      await edit.mutateAsync({ kind: 'updateRow', rowId: row.id, patch: draft });
      notifySuccess(
        translateNow('{no} {subTopic} saved.', { no: row.no, subTopic: draft.subTopic }),
      );
      close();
    } catch (err) {
      notifyError(err, 'Could not save the row');
    }
  };

  const saveTable = async (table: DeviceTable | null) => {
    if (!row) return;
    try {
      const doc = await edit.mutateAsync({
        kind: 'updateRow',
        rowId: row.id,
        patch: { deviceTable: table },
      });
      // A saved table replaces the typed text (the server cleared it too).
      if (table) set({ device: '' });
      onChanged(doc);
      setEditingTable(false);
      notifySuccess(table ? 'Device under test table saved.' : 'Back to the values from the runs.');
    } catch (err) {
      notifyError(err, 'Could not save the table');
    }
  };

  const generatedField = (key: 'device' | 'pic' | 'docNo', label: string, multiline = false) => {
    if (!row || !draft) return null;
    const generated = row.generated[key];
    const Field = multiline ? Textarea : Input;
    return (
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${id}-${key}`}>{label}</Label>
          {draft[key] && generated && (
            <Button type="button" variant="ghost" size="sm" onClick={() => set({ [key]: '' })}>
              <RotateCcw />

              {t('Use generated')}
            </Button>
          )}
        </div>
        <Field
          id={`${id}-${key}`}
          {...(multiline ? { rows: 3 } : {})}
          maxLength={4000}
          placeholder={generated || undefined}
          value={draft[key]}
          onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) =>
            set({ [key]: e.currentTarget.value })
          }
        />
      </div>
    );
  };

  return (
    <Dialog open={row !== null} onOpenChange={(o) => !o && requestClose()}>
      <DialogContent className="sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>
            {row?.no} {row?.subTopic}
          </DialogTitle>
          <DialogDescription>
            {t(
              'Empty Device under test, PIC, Result and Doc No. use the values of the linked suites (their runs in this plan and their summary report).',
            )}
          </DialogDescription>
        </DialogHeader>
        {row && draft && (
          <form
            id={`${id}-form`}
            className="flex max-h-[64vh] flex-col gap-4 overflow-y-auto pr-1"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-sub`}>{t('Sub topic')}</Label>
              <Input
                id={`${id}-sub`}
                required
                maxLength={300}
                value={draft.subTopic}
                onChange={(e) => set({ subTopic: e.currentTarget.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={draft.notTested}
                onCheckedChange={(v) => set({ notTested: v === true })}
                aria-label={t('Not tested in this step')}
              />

              {t('Not tested in this step (grey; the data stays)')}
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-purpose`}>{t('Purpose')}</Label>
                <Textarea
                  id={`${id}-purpose`}
                  rows={3}
                  maxLength={4000}
                  value={draft.purpose}
                  onChange={(e) => set({ purpose: e.currentTarget.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-cat`}>{t('Test category')}</Label>
                <Textarea
                  id={`${id}-cat`}
                  rows={3}
                  maxLength={4000}
                  value={draft.category}
                  onChange={(e) => set({ category: e.currentTarget.value })}
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`${id}-env`}>{t('Test environment')}</Label>
              <Textarea
                id={`${id}-env`}
                rows={2}
                maxLength={4000}
                value={draft.environment}
                onChange={(e) => set({ environment: e.currentTarget.value })}
              />
              <PictureList
                rowId={row.id}
                slot="plan_row_env"
                list={row.pictures.environment}
                planId={planId}
                onChanged={onChanged}
              />
            </div>
            <div className="grid gap-1.5">
              {(() => {
                const table = shownDeviceTable(row);
                if (!table)
                  return (
                    <>
                      {generatedField('device', 'Device under test', true)}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="w-fit"
                        onClick={() => setEditingTable(true)}
                      >
                        <Table2 />
                        {draft.device.trim() ? t('Turn into a table…') : t('Edit as a table…')}
                      </Button>
                    </>
                  );
                return (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <Label>{t('Device under test')}</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingTable(true)}
                      >
                        <Table2 />

                        {t('Edit table…')}
                      </Button>
                    </div>
                    <div className="overflow-auto">
                      <DeviceTableView
                        table={table}
                        label={t('Device under test of {no} {subTopic}', {
                          no: row.no,
                          subTopic: row.subTopic,
                        })}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {row.deviceTable ? t('Edited table.') : t('From the linked test runs.')}
                    </p>
                  </>
                );
              })()}
              <DeviceTableEditor
                row={{ ...row, device: draft.device }}
                open={editingTable}
                saving={edit.isPending}
                onClose={() => setEditingTable(false)}
                onSave={(table) => void saveTable(table)}
                pictures={
                  <PictureList
                    rowId={row.id}
                    slot="plan_row_device"
                    list={row.pictures.device}
                    planId={planId}
                    onChanged={onChanged}
                  />
                }
              />
              <PictureList
                rowId={row.id}
                slot="plan_row_device"
                list={row.pictures.device}
                planId={planId}
                onChanged={onChanged}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {generatedField('pic', 'PIC')}
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-result`}>{t('Result')}</Label>
                <Select
                  value={draft.result || GENERATED}
                  onValueChange={(v) => set({ result: v === GENERATED ? '' : v })}
                  disabled={!results}
                >
                  <SelectTrigger id={`${id}-result`} aria-label={t('Result')} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GENERATED}>
                      {t('From the results')}
                      {row.generated.result ? ` (${row.generated.result})` : ''}
                    </SelectItem>
                    {(results ?? []).map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {generatedField('docNo', 'Doc No. of the test summary')}
              <div className="grid gap-1.5">
                <Label htmlFor={`${id}-remark`}>{t('Remark')}</Label>
                <Input
                  id={`${id}-remark`}
                  maxLength={4000}
                  value={draft.remark}
                  onChange={(e) => set({ remark: e.currentTarget.value })}
                />
              </div>
            </div>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1 text-sm font-medium">
                {t('Linked suites (results from TMT)')}
              </legend>
              {suites.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('The plan has no test runs; fill the row by hand.')}
                </p>
              ) : (
                <div className="grid gap-1 sm:grid-cols-2">
                  {suites.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={draft.suiteIds.includes(s.id)}
                        aria-label={t('Link {name}', { name: s.name })}
                        onCheckedChange={(v) =>
                          set({
                            suiteIds:
                              v === true
                                ? [...draft.suiteIds, s.id]
                                : draft.suiteIds.filter((x) => x !== s.id),
                          })
                        }
                      />
                      {s.topic ? `${s.topic} · ` : ''}
                      {s.name}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          </form>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={requestClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form={`${id}-form`} loading={edit.isPending}>
            {t('Save row')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Pictures of one cell: thumbnails with remove, and add from a file. */
function PictureList({
  rowId,
  slot,
  list,
  planId,
  onChanged,
}: {
  rowId: number;
  slot: 'plan_row_env' | 'plan_row_device';
  list: AttachmentDTO[];
  planId: number;
  onChanged: (doc: TestPlanDocDTO) => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const upload = useUploadAttachment(projectId);
  const remove = useDeleteAttachment(projectId);
  const doc = useTestPlan(projectId, planId);
  const picker = useRef<HTMLInputElement>(null);
  const refresh = async () => {
    const next = await doc.refetch();
    if (next.data) onChanged(next.data);
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {list.map((a) => (
        <span key={a.id} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- served by the API */}
          <img
            src={attachmentUrl(projectId, a.id)}
            alt={a.fileName}
            className="h-16 max-w-32 rounded border object-contain"
          />
          <IconButton
            label={t('Remove picture {fileName}', { fileName: a.fileName })}
            className="absolute -top-2 -right-2 size-5 rounded-full bg-background"
            onClick={async () => {
              try {
                await remove.mutateAsync({ attachmentId: a.id, entityType: slot, entityId: rowId });
                await refresh();
              } catch (err) {
                notifyError(err, 'Could not remove the picture');
              }
            }}
          >
            <X className="size-3" />
          </IconButton>
        </span>
      ))}
      <input
        ref={picker}
        type="file"
        accept="image/png,image/jpeg,image/gif"
        hidden
        aria-label={slot === 'plan_row_env' ? t('Environment picture') : t('Device picture')}
        onChange={async (e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (!file) return;
          try {
            await upload.mutateAsync({ entityType: slot, entityId: rowId, file });
            await refresh();
          } catch (err) {
            notifyError(err, 'Could not add the picture');
          }
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        loading={upload.isPending}
        onClick={() => picker.current?.click()}
      >
        <ImagePlus />

        {t('Attach picture')}
      </Button>
    </div>
  );
}
