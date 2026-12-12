'use client';

import {
  DEFAULT_DEVICE_TABLE_COLORS,
  deviceTableSettingsSchema,
  lowContrast,
  readableText,
  shade,
  type DeviceTableColors,
  type ProjectDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useOptions } from '@/services/options';
import { useUpdateProject } from '@/services/projects';
import { ColorField } from './color-field';

type ColorKey = Exclude<keyof DeviceTableColors, 'stripe'>;
const FIELDS: { key: ColorKey; label: string }[] = [
  { key: 'headerBg', label: 'Header background' },
  { key: 'headerText', label: 'Header text' },
  { key: 'groupBg', label: 'Group row background (C)' },
  { key: 'groupText', label: 'Group row text (C)' },
  { key: 'mergedFill', label: 'Merged cells' },
];
/** Stripe colour used when "Striped rows" is switched on before a colour was chosen. */
const FALLBACK_STRIPE = '#F8F9FA';

/** Small sample of view A and C with the colours being edited. */
function Preview({ colors }: { colors: DeviceTableColors }) {
  const t = useT();
  const cell = 'px-2 py-1 text-[11px]';
  return (
    <table
      aria-label={t('Colour preview')}
      className="border-collapse overflow-hidden rounded-md border"
    >
      <thead>
        <tr style={{ backgroundColor: colors.groupBg, color: colors.groupText }}>
          <th colSpan={2} className={`${cell} text-[10px] tracking-wide uppercase`}>
            {t('Group')}
          </th>
        </tr>
        <tr style={{ backgroundColor: shade(colors.groupBg, -0.25), color: colors.groupText }}>
          <th className={`${cell} text-left`}>{t('Unit')}</th>
          <th className={`${cell} text-left`}>{t('Phone')}</th>
        </tr>
        <tr style={{ backgroundColor: colors.headerBg, color: colors.headerText }}>
          <th className={`${cell} text-left`}>{t('Unit')}</th>
          <th className={`${cell} text-left`}>{t('Phone')}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td rowSpan={2} className={cell} style={{ backgroundColor: colors.mergedFill }}>
            {t('ACU-01')}
          </td>
          <td className={cell}>{t('Phone A')}</td>
        </tr>
        <tr style={colors.stripe ? { backgroundColor: colors.stripe } : undefined}>
          <td className={cell}>{t('Phone B')}</td>
        </tr>
      </tbody>
    </table>
  );
}

/** Project colours of the Device under test tables (A, C, "As on screen" print and Excel A / C). */
export function DeviceColorsCard({
  project,
  readOnly,
}: {
  project: ProjectDTO;
  readOnly: boolean;
}) {
  const t = useT();
  const update = useUpdateProject(project.id);
  const options = useOptions();
  const [draft, setDraft] = useState<DeviceTableColors>(project.deviceTableSettings.colors);
  const set = (patch: Partial<DeviceTableColors>) => setDraft((d) => ({ ...d, ...patch }));
  const presets = options.data?.colors.presets ?? [];
  const minContrast = options.data?.colors.minContrast;

  // Text that is hard to read on its fill (the picker keeps working; this is only a warning).
  const warnings = [
    { text: 'Header text', bg: draft.headerBg, fg: draft.headerText },
    { text: 'Group row text', bg: draft.groupBg, fg: draft.groupText },
  ].filter((w) => lowContrast(w.bg, w.fg));

  const save = async () => {
    // Limits and default view are saved by the card above: always send the stored ones.
    const parsed = deviceTableSettingsSchema.safeParse({
      ...project.deviceTableSettings,
      colors: draft,
    });
    if (!parsed.success) return notifyError(parsed.error, 'Colours must be #RRGGBB');
    try {
      const saved = await update.mutateAsync({ deviceTableSettings: parsed.data });
      setDraft(saved.deviceTableSettings.colors);
      notifySuccess('Table colours saved.');
    } catch (err) {
      notifyError(err, 'Could not save the colours');
    }
  };

  return (
    <Card className="gap-1 px-5" aria-labelledby="dut-colors-title">
      <h2 id="dut-colors-title" className="font-semibold">
        {t('Device under test colours')}
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {t(
          'Used by views A and C, by the "as on screen" print styles and by Excel styles A and C. The formal style stays black and white. Colours of single types and values are set in the Device library.',
        )}
      </p>
      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
        <div className="grid max-w-[680px] flex-1 gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <ColorField
              key={f.key}
              label={f.label}
              value={draft[f.key]}
              presets={presets}
              disabled={readOnly || !options.data}
              onChange={(c) => set({ [f.key]: c } as Partial<DeviceTableColors>)}
            />
          ))}
          <div className="grid content-start gap-1.5">
            <div className="flex items-center gap-2">
              <Checkbox
                id="dut-striped"
                checked={draft.stripe !== null}
                disabled={readOnly}
                onCheckedChange={(on) => set({ stripe: on ? FALLBACK_STRIPE : null })}
              />
              <Label htmlFor="dut-striped">{t('Striped rows')}</Label>
            </div>
            {draft.stripe !== null && (
              <ColorField
                label={t('Stripe colour')}
                value={draft.stripe}
                presets={presets}
                disabled={readOnly}
                onChange={(c) => set({ stripe: c })}
              />
            )}
          </div>
        </div>
        <Preview colors={draft} />
      </div>
      {warnings.length > 0 && (
        <ul role="alert" className="mt-3 text-sm text-amber-700">
          {warnings.map((w) => (
            <li key={w.text}>
              {w.text} {t('is hard to read on its background')}
              {minContrast ? ` (aim for a contrast of at least ${minContrast}:1)` : ''}
              {t('. Try')} {readableText(w.bg) === '#FFFFFF' ? 'white' : 'dark'} {t('text.')}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => setDraft(DEFAULT_DEVICE_TABLE_COLORS)}
            disabled={update.isPending}
          >
            {t('Reset to default')}
          </Button>
          <Button loading={update.isPending} onClick={() => void save()}>
            {t('Save colours')}
          </Button>
        </div>
      )}
    </Card>
  );
}
