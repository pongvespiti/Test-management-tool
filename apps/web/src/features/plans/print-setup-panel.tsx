'use client';

import type { PrintSetup } from '@tmt/shared';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useT } from '@/lib/i18n';
import { VIEW_LABELS } from './device-table-views';

type Choice<K extends keyof PrintSetup> = { value: PrintSetup[K] & string; label: string }[];

const PAPER: Choice<'paper'> = [
  { value: 'A4', label: 'A4' },
  { value: 'A3', label: 'A3' },
];
const ORIENTATION: Choice<'orientation'> = [
  { value: 'landscape', label: 'Landscape' },
  { value: 'portrait', label: 'Portrait' },
];
const MARGINS: Choice<'margins'> = [
  { value: 'narrow', label: 'Narrow' },
  { value: 'normal', label: 'Normal' },
  { value: 'wide', label: 'Wide' },
];
const FIT: Choice<'fit'> = [
  { value: 'width', label: 'Fit to page width' },
  { value: 'actual', label: '100 %' },
];
const PAGE_HEADER: Choice<'pageHeader'> = [
  { value: 'every', label: 'Every page' },
  { value: 'first', label: 'First page only' },
];
const SIGN_BOXES: Choice<'signBoxes'> = [
  { value: 'first', label: 'First page' },
  { value: 'every', label: 'Every page' },
  { value: 'last', label: 'Last page' },
];
const LONG_ROWS: Choice<'longRows'> = [
  { value: 'continue', label: 'Continue on the next page' },
  { value: 'move', label: 'Move the whole row to a new page' },
];
const SCREEN_VIEWS = ['A', 'B', 'C', 'D', 'F'] as const;
const DEVICE_STYLE: Choice<'deviceStyle'> = [
  { value: 'formal', label: 'Formal (black and white)' },
  ...SCREEN_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v] })),
];

/**
 * Page setup of the printed test plan: paper, margins, scaling, what repeats on every page, row
 * splitting, page breaks and the Device under test style.
 */
export function PrintSetupPanel({
  setup,
  onChange,
  readOnly,
}: {
  setup: PrintSetup;
  onChange: (next: PrintSetup) => void;
  readOnly: boolean;
}) {
  const t = useT();
  const optionLabel = (value: string, label: string) =>
    SCREEN_VIEWS.some((v) => v === value)
      ? t('As on screen · {view} {name}', { view: value, name: t(label) })
      : t(label);
  const select = <K extends keyof PrintSetup>(key: K, label: string, options: Choice<K>) => (
    <div className="grid gap-1">
      <Label htmlFor={`print-${key}`} className="text-xs">
        {t(label)}
      </Label>
      <Select
        value={String(setup[key])}
        onValueChange={(v) => onChange({ ...setup, [key]: v })}
        disabled={readOnly}
      >
        <SelectTrigger id={`print-${key}`} size="sm" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {optionLabel(o.value, o.label)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
  const toggle = (key: 'repeatTableHeader' | 'pageNumbers' | 'breakPerTopic', label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <Switch
        checked={setup[key]}
        disabled={readOnly}
        onCheckedChange={(v) => onChange({ ...setup, [key]: v })}
        aria-label={t(label)}
      />
      {t(label)}
    </label>
  );
  return (
    <section
      aria-label={t('Page setup')}
      className="no-print grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {select('paper', 'Paper', PAPER)}
      {select('orientation', 'Orientation', ORIENTATION)}
      {select('margins', 'Margins', MARGINS)}
      {select('fit', 'Scale', FIT)}
      {select('pageHeader', 'Title and Doc No.', PAGE_HEADER)}
      {select('signBoxes', 'Signature boxes', SIGN_BOXES)}
      {select('longRows', 'A row longer than a page', LONG_ROWS)}
      {select('deviceStyle', 'Device under test', DEVICE_STYLE)}
      <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-4 lg:flex-row lg:gap-6">
        {toggle('repeatTableHeader', 'Repeat the table header on every page')}
        {toggle('pageNumbers', 'Page numbers (Page x / y)')}
        {toggle('breakPerTopic', 'New page for every topic')}
      </div>
      <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">
        {t(
          "Click “Page break” between two rows below to start a new page there. In the browser's print dialog, switch off “Headers and footers” so the browser does not add its own date and address.",
        )}
        {readOnly ? ` ${t('Only testers and leads can save the page setup.')}` : ''}
      </p>
    </section>
  );
}
