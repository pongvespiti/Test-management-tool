'use client';

import { serverStartChoices, type AppVersionDTO } from '@tmt/shared';
import { SegmentedControl } from '@/components/common/list-controls';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import type { ServerChoice } from './server-draft-model';

const EVERY = 'every';
const ON = { value: 'on', label: 'On|server' } as const;
const OFF = { value: 'off', label: 'Off|server' } as const;
const CLEAR = { value: 'clear', label: 'Not recorded|catalog' } as const;

/** On, Off and, for all markets, Not recorded; with On the first version it is on in. */
export function ChoiceControls({
  name,
  choice,
  versions,
  storedVersionId = null,
  forMarket = false,
  disabled,
  onChange,
}: {
  /** What is set, for the names of the controls: "ACM22R", "ACM35R, TW only". */
  name: string;
  choice: ServerChoice | null;
  versions: readonly AppVersionDTO[];
  /** Offered also when it is retired. */
  storedVersionId?: number | null;
  /** A value for one market is taken away instead of set to Not recorded. */
  forMarket?: boolean;
  disabled?: boolean;
  onChange: (choice: ServerChoice) => void;
}) {
  const t = useT();
  const state = choice?.state === 'open' ? null : (choice?.state ?? null);
  const from = choice?.state === 'on' ? choice.from : undefined;
  const offered = serverStartChoices(versions, storedVersionId);
  const picked =
    from === null ? EVERY : offered.some((v) => v.id === from?.id) ? String(from!.id) : '';
  return (
    <>
      <SegmentedControl<'on' | 'off' | 'clear' | ''>
        aria-label={t('Value of {name}', { name })}
        value={state ?? ''}
        disabled={disabled}
        options={forMarket ? [ON, OFF] : [ON, OFF, CLEAR]}
        // Nothing is preselected with On: the person says from which version.
        onChange={(next) => onChange({ state: next || 'clear' })}
      />
      {choice?.state === 'on' && (
        <Select
          value={picked}
          disabled={disabled}
          onValueChange={(value) => {
            const version = offered.find((v) => String(v.id) === value);
            onChange({
              state: 'on',
              from: version ? { id: version.id, name: version.name } : null,
            });
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label={t('Start version of {name}', { name })}
            aria-invalid={picked === '' || undefined}
          >
            <span className="flex gap-1">
              {picked && <span className="text-muted-foreground">{t('From:|server')}</span>}
              <SelectValue placeholder={t('Choose a version|server')} />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={EVERY}>{t('Every version')}</SelectItem>
            {offered.map((v) => (
              <SelectItem key={v.id} value={String(v.id)}>
                {v.retired ? t('{version} (retired)', { version: v.name }) : v.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </>
  );
}
