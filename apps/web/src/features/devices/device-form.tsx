'use client';

import {
  createDeviceSchema,
  DEVICE_KINDS,
  itemPath,
  isInactive,
  osSuggestions,
  type DeviceDTO,
} from '@tmt/shared';
import { DEVICE_KIND_LABELS } from '@/lib/labels';
import { useState } from 'react';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useDeviceLibrary } from '@/services/device-library';
import { useCreateDevice, useUpdateDevice } from '@/services/devices';
import { schemaErrors } from '@/lib/form-errors';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';

const FIELD = 'flex flex-col gap-1.5';
const LABEL = 'text-sm font-medium';

/** Register a device, or edit one. */
export function DeviceForm({ device, onClose }: { device: DeviceDTO | null; onClose: () => void }) {
  const t = useT();
  const { projectId } = useProject();
  const create = useCreateDevice(projectId);
  const update = useUpdateDevice(projectId);
  const [kind, setKind] = useState(device?.kind ?? 'unit');
  const [name, setName] = useState(device?.name ?? '');
  const [model, setModel] = useState(device?.model ?? '');
  const [libraryItemId, setLibraryItemId] = useState<string | null>(device?.libraryItemId ?? null);
  const library = useDeviceLibrary(projectId).data ?? { types: [], items: [] };
  const modelOptions = library.items
    .filter((i) => i.id === libraryItemId || !isInactive(library, i.id))
    .map((i) => ({
      value: i.id,
      label: itemPath(library, i.id) ?? i.value,
    }));
  const osOptions = libraryItemId ? osSuggestions(library, libraryItemId) : [];
  const [serial, setSerial] = useState(device?.serial ?? '');
  const [osVersion, setOsVersion] = useState(device?.osVersion ?? '');
  const [note, setNote] = useState(device?.note ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async () => {
    const body = { kind, name, model, serial, osVersion, note, libraryItemId };
    const found = schemaErrors(createDeviceSchema, body);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setErrors({});
    try {
      if (device) await update.mutateAsync({ deviceId: device.id, ...body });
      else await create.mutateAsync(body);
      notifySuccess(device ? `${name.trim()} saved.` : `Device ${name.trim()} added.`);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DEVICE_NAME_TAKEN')
        setErrors({ name: 'Another device has this name' });
      else notifyError(err, 'Could not save the device');
    }
  };

  const error = (field: string) =>
    errors[field] ? <p className="text-sm text-destructive">{errors[field]}</p> : null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{device ? `Edit ${device.name}` : t('New device')}</DialogTitle>
          <DialogDescription>
            {t(
              'A unit, phone or router the team tests with. Whoever takes it is shown as its holder.',
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className={FIELD}>
            <span className={LABEL} id="device-kind-label">
              {t('Kind')}
            </span>
            <SegmentedControl
              aria-label={t('Kind')}
              value={kind}
              onChange={setKind}
              options={DEVICE_KINDS.map((k) => ({ value: k, label: DEVICE_KIND_LABELS[k] }))}
            />
          </div>
          <div className={FIELD}>
            <label htmlFor="device-name" className={LABEL}>
              {t('Name')}
            </label>
            <Input
              id="device-name"
              autoFocus={!device}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('Unit A, Phone K9, Router R1 …')}
              aria-invalid={!!errors.name}
            />
            {error('name')}
          </div>
          {library.items.length > 0 && (
            <div className={FIELD}>
              <span className={LABEL}>{t('Model from the library')}</span>
              <ComboboxSelect
                aria-label={t('Model from the library')}
                options={modelOptions}
                value={libraryItemId}
                clearLabel={t('Not in the library')}
                placeholder={t('Not in the library')}
                onChange={(v) => {
                  setLibraryItemId(v);
                  const item = library.items.find((i) => i.id === v);
                  if (item) setModel(item.value);
                }}
              />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={FIELD}>
              <label htmlFor="device-model" className={LABEL}>
                {t('Model')}
              </label>
              <Input id="device-model" value={model} onChange={(e) => setModel(e.target.value)} />
              {error('model')}
            </div>
            <div className={FIELD}>
              <label htmlFor="device-serial" className={LABEL}>
                {t('Serial number')}
              </label>
              <Input
                id="device-serial"
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
                className="font-mono"
              />
              {error('serial')}
            </div>
          </div>
          <div className={FIELD}>
            <label htmlFor="device-os" className={LABEL}>
              {t('OS / firmware')}
            </label>
            <Input
              id="device-os"
              list={osOptions.length > 0 ? 'device-os-options' : undefined}
              value={osVersion}
              onChange={(e) => setOsVersion(e.target.value)}
              placeholder={t('Android 15, FW 2.0.1 …')}
            />
            {osOptions.length > 0 && (
              <datalist id="device-os-options">
                {osOptions.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            )}
            {error('osVersion')}
          </div>
          <div className={FIELD}>
            <label htmlFor="device-note" className={LABEL}>
              {t('Note')}
            </label>
            <Textarea
              id="device-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            {error('note')}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={create.isPending || update.isPending}>
              {device ? t('Save') : t('Add device')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
