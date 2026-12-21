'use client';

import {
  DEVICE_TABLE_VIEWS,
  deviceTableSettingsSchema,
  type DeviceTableSettings,
  type DeviceTableView,
  type ProjectDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { VIEW_LABELS } from '@/features/plans/device-table-views';
import { useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useUpdateProject } from '@/services/projects';

type LimitKey = keyof DeviceTableSettings['limits'];
const LIMIT_FIELDS: { key: LimitKey; label: string }[] = [
  { key: 'A', label: 'A · Table: rows' },
  { key: 'B', label: 'B · Cards: phones per unit' },
  { key: 'C', label: 'C · Grouped: rows' },
  { key: 'D', label: 'D · Tree: leaves' },
  { key: 'fRows', label: 'F · Matrix: rows' },
  { key: 'fCols', label: 'F · Matrix: columns' },
];

/** Project default view and the limits before "Show all" of the Device under test tables. */
export function DeviceTableSettingsCard({
  project,
  readOnly,
}: {
  project: ProjectDTO;
  readOnly: boolean;
}) {
  const t = useT();
  const update = useUpdateProject(project.id);
  const [draft, setDraft] = useState(project.deviceTableSettings);
  const [error, setError] = useState<string | null>(null);
  const setLimit = (key: LimitKey, value: string) =>
    setDraft((d) => ({ ...d, limits: { ...d.limits, [key]: Number(value) } }));

  const save = async () => {
    const parsed = deviceTableSettingsSchema.safeParse(draft);
    if (!parsed.success) {
      setError('Every limit must be a whole number from 1 to 200.');
      return;
    }
    setError(null);
    try {
      // Colours are saved by their own card: keep the stored ones.
      const saved = await update.mutateAsync({
        deviceTableSettings: { ...parsed.data, colors: project.deviceTableSettings.colors },
      });
      setDraft(saved.deviceTableSettings);
      notifySuccess('Device under test settings saved.');
    } catch (err) {
      notifyError(err, 'Could not save the settings');
    }
  };

  return (
    <Card className="gap-1 px-5" aria-labelledby="dut-settings-title">
      <h2 id="dut-settings-title" className="font-semibold">
        {t('Device under test tables')}
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {t(
          'The view everyone sees until they pick their own, and how much each view shows in the test plan before "Show all".',
        )}
      </p>
      <div className="grid max-w-[640px] gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="dut-default-view">{t('Default view')}</Label>
          <Select
            value={draft.defaultView}
            onValueChange={(v) => setDraft((d) => ({ ...d, defaultView: v as DeviceTableView }))}
            disabled={readOnly}
          >
            <SelectTrigger id="dut-default-view" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEVICE_TABLE_VIEWS.map((v) => (
                <SelectItem key={v} value={v}>
                  {v} · {t(VIEW_LABELS[v])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div />
        {LIMIT_FIELDS.map((f) => (
          <div key={f.key} className="grid gap-1.5">
            <Label htmlFor={`dut-limit-${f.key}`}>{f.label}</Label>
            <Input
              id={`dut-limit-${f.key}`}
              type="number"
              inputMode="numeric"
              min={1}
              value={String(draft.limits[f.key])}
              disabled={readOnly}
              onChange={(e) => setLimit(f.key, e.currentTarget.value)}
            />
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {!readOnly && (
        <div className="mt-3 flex justify-end">
          <Button loading={update.isPending} onClick={() => void save()}>
            {t('Save view settings')}
          </Button>
        </div>
      )}
    </Card>
  );
}
