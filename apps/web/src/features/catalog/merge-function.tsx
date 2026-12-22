'use client';

import {
  catalogSpecKey,
  type CatalogFunctionDTO,
  type CatalogMergeConflictDTO,
  type CatalogMergePreviewDTO,
  type CatalogSpecValue,
} from '@tmt/shared';
import { useId, useState } from 'react';
import { ErrorAlert, QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCatalogMergePreview, useMergeCatalogFunction } from '@/services/catalog-functions';
import { NOTICE_FOCUS } from './focus-notice';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';

/**
 * Merging a duplicate into `target`, in two steps: choose the duplicate, then check the values that
 * differ. `functions` = those in use.
 */
export function MergeFunction({
  target,
  functions,
  onClose,
}: {
  target: CatalogFunctionDTO;
  functions: readonly CatalogFunctionDTO[];
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const [picked, setPicked] = useState('');
  const [checking, setChecking] = useState<number | null>(null);

  if (checking !== null)
    return (
      <CheckValues
        target={target}
        fromId={checking}
        onBack={() => setChecking(null)}
        onClose={onClose}
      />
    );
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        <b>{t('Merge a duplicate into {name}.', { name: target.name })}</b>{' '}
        {t(
          'Spec values of the duplicate move here. Where both have a value that differs, you choose. The duplicate is then removed.',
        )}
      </p>
      <Label htmlFor={id} className="gap-1">
        {t('Duplicate function')}
        <span aria-hidden className="text-destructive">
          *
        </span>
      </Label>
      <div className="flex flex-wrap gap-2">
        <Select value={picked} onValueChange={setPicked}>
          <SelectTrigger id={id} autoFocus className="min-w-0 flex-1">
            <SelectValue placeholder={t('Choose the function that goes away')} />
          </SelectTrigger>
          <SelectContent>
            {functions
              .filter((f) => f.id !== target.id)
              .map((f) => (
                <SelectItem key={f.id} value={String(f.id)}>
                  {f.groupName}: {f.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button
          variant="outline"
          disabled={picked === ''}
          onClick={() => setChecking(Number(picked))}
        >
          {t('Next: check values')}
        </Button>
      </div>
    </div>
  );
}

interface StepProps {
  target: CatalogFunctionDTO;
  fromId: number;
  onBack: () => void;
  onClose: () => void;
}

function CheckValues(props: StepProps) {
  const preview = useCatalogMergePreview(props.target.id, props.fromId);
  // After a refused merge a failed refresh must not take away the step and its message.
  if (preview.data) return <Conflicts {...props} preview={preview.data} />;
  return <QueryState query={preview}>{null}</QueryState>;
}

const conflictKey = (c: CatalogMergeConflictDTO) => catalogSpecKey(c.modelId, c.controlPath);

function Conflicts({
  target,
  fromId,
  onBack,
  onClose,
  preview,
}: StepProps & { preview: CatalogMergePreviewDTO }) {
  const t = useT();
  const merge = useMergeCatalogFunction(target.id);
  const [chosen, setChosen] = useState<ReadonlyMap<string, CatalogSpecValue>>(new Map());
  const [failure, setFailure] = useState<unknown>(null);
  const { duplicate, conflicts, movedCount } = preview;
  // A choice counts only while it is one of the two values there are.
  const choices = conflicts.flatMap((c) => {
    const value = chosen.get(conflictKey(c));
    return value === c.targetValue || value === c.duplicateValue
      ? [{ modelId: c.modelId, controlPath: c.controlPath, value }]
      : [];
  });

  const send = async () => {
    setFailure(null);
    try {
      await merge.mutateAsync({ fromId, choices });
      notifySuccess(
        translateNow('{from} merged into {name}.', { from: duplicate.name, name: target.name }),
      );
      onClose();
    } catch (error) {
      setFailure(error);
    }
  };

  const title = t('Merge {from} into {name}', { from: duplicate.name, name: target.name });
  return (
    // "Next" is gone with step 1: the focus goes to this step.
    <div
      {...NOTICE_FOCUS}
      role="group"
      aria-label={title}
      className="flex flex-col gap-3 text-sm outline-none"
    >
      <p>
        <b>{title}</b>
      </p>
      <p>
        {movedCount > 0 &&
          t('Moved without a question: {values}.', { values: pluralize(movedCount, 'value') })}{' '}
        {conflicts.length === 0
          ? t('No value differs.')
          : t('Choose the value to keep where the two differ.')}
      </p>
      {conflicts.length > 0 && (
        <ul className="flex max-h-56 flex-col gap-3 overflow-y-auto">
          {conflicts.map((c) => {
            const key = conflictKey(c);
            const cell = t(CONTROL_PATH_TEXTS[c.controlPath].cell, { name: c.modelCode });
            return (
              <li key={key} className="flex flex-col gap-1.5">
                <span className="font-semibold">{cell}</span>
                <RadioGroup
                  aria-label={cell}
                  className="flex flex-wrap gap-x-6 gap-y-1.5"
                  value={chosen.get(key) ?? ''}
                  onValueChange={(v) =>
                    setChosen((before) => new Map(before).set(key, v as CatalogSpecValue))
                  }
                >
                  {[
                    { value: c.targetValue, from: target.name },
                    { value: c.duplicateValue, from: duplicate.name },
                  ].map(({ value, from }) => (
                    <label key={value} className="flex items-center gap-2">
                      <RadioGroupItem value={value} />
                      {t('{value} (from {name})', {
                        value: t(SPEC_VALUE_TEXTS[value].label),
                        name: from,
                      })}
                    </label>
                  ))}
                </RadioGroup>
              </li>
            );
          })}
        </ul>
      )}
      <ErrorAlert title="Could not merge" error={failure} />
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" disabled={merge.isPending} onClick={onBack}>
          {t('Back')}
        </Button>
        <Button size="sm" variant="outline" disabled={merge.isPending} onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button
          size="sm"
          loading={merge.isPending}
          disabled={choices.length !== conflicts.length}
          onClick={() => void send()}
        >
          {t('Merge')}
        </Button>
      </div>
    </div>
  );
}
