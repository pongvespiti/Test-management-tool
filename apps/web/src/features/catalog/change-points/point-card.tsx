'use client';

import type { CatalogChangeDecision } from '@tmt/shared';
import { Trash2 } from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/common/icon-button';
import { SegmentedControl } from '@/components/common/list-controls';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { CATALOG_CHANGE_DECISION_LABELS } from '@/lib/labels';
import { useOptions } from '@/services/options';
import { DECISION_ICONS } from './decision-pill';
import { FunctionPicker } from './function-picker';
import type { PointDraft } from './review-form';
import { pointFieldNames } from './review-texts';
import { TouchedFunctions } from './touched-functions';
import type { Review } from './use-review';

/** One change point: what changed, the functions it touches, the decision and its reason. */
export function PointCard({
  point,
  n,
  modelId,
  review,
  onRemove,
}: {
  point: PointDraft;
  /** 1 for the first. */
  n: number;
  modelId: number;
  review: Review;
  onRemove: () => void;
}) {
  const t = useT();
  const id = useId();
  const names = pointFieldNames(t);
  const options = useOptions().data;
  const [picking, setPicking] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const change = (patch: Partial<PointDraft>) => review.changePoint(point.key, patch);
  const inUse = (review.functions ?? []).filter((f) => f.retiredAt === null);
  const chosen = new Set(point.functions.map((f) => f.functionId));
  const added = (functions: typeof inUse) =>
    functions
      .filter((f) => !chosen.has(f.id))
      .map(({ id: functionId, name }) => ({
        functionId,
        name,
        controlPaths: [...(options?.values.catalogControlPaths ?? [])],
        stored: [],
      }));
  const closePicker = () => {
    setPicking(false);
    addButton.current?.focus();
  };

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-lg border bg-card px-4 pt-3 pb-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 id={`${id}-title`} className="text-sm font-semibold">
          {t('Change point {n}', { n })}
        </h3>
        <IconButton label={t('Remove change point {n}', { n })} onClick={onRemove}>
          <Trash2 />
        </IconButton>
      </div>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,266px)]">
        <div className="flex flex-col gap-1.5">
          <FieldName htmlFor={`${id}-text`} required>
            {names.text}
          </FieldName>
          <Textarea
            id={`${id}-text`}
            // A card the person just added; the saved ones are there from the start.
            autoFocus={point.id === null && point.text === ''}
            required
            rows={1}
            className="min-h-9"
            maxLength={options?.limits.catalog.maxChangePointText}
            value={point.text}
            onChange={(e) => change({ text: e.currentTarget.value })}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span id={`${id}-functions`} className="text-sm leading-none font-medium">
            {names.functions}
          </span>
          <TouchedFunctions
            labelledBy={`${id}-functions`}
            point={n}
            value={point.functions}
            functions={review.functions}
            picking={picking}
            addButton={addButton}
            onPick={() => setPicking((v) => !v)}
            onChange={(functions) => change({ functions })}
          />
        </div>
        {picking && (
          <FunctionPicker
            functions={inUse}
            chosen={chosen}
            modelId={modelId}
            onToggle={(fn, on) =>
              change({
                functions: on
                  ? [...point.functions, ...added([fn])]
                  : point.functions.filter((f) => f.functionId !== fn.id),
              })
            }
            onAddAll={() => change({ functions: [...point.functions, ...added(inUse)] })}
            onDone={closePicker}
          />
        )}
        <div className="flex flex-col gap-1.5">
          <FieldName htmlFor={`${id}-reason`} required>
            {names.reason}
          </FieldName>
          <Input
            id={`${id}-reason`}
            required
            autoComplete="off"
            maxLength={options?.limits.catalog.maxReason}
            value={point.reason}
            onChange={(e) => change({ reason: e.currentTarget.value })}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <FieldName id={`${id}-decision`} required>
            {names.decision}
          </FieldName>
          <SegmentedControl<CatalogChangeDecision | ''>
            aria-labelledby={`${id}-decision`}
            size="default"
            value={point.decision ?? ''}
            disabled={!options}
            onChange={(decision) => decision && change({ decision })}
            options={(options?.values.catalogChangeDecisions ?? []).map((value) => {
              const Icon = DECISION_ICONS[value];
              return {
                value,
                label: CATALOG_CHANGE_DECISION_LABELS[value],
                icon: <Icon aria-hidden />,
              };
            })}
          />
        </div>
      </div>
    </section>
  );
}

/** Label of a field with the red star of a required one. */
export function FieldName({
  id,
  htmlFor,
  required,
  children,
}: {
  id?: string;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <Label id={id} htmlFor={htmlFor} className="gap-1 leading-none">
      {children}
      {required && (
        <span aria-hidden className="text-destructive">
          *
        </span>
      )}
    </Label>
  );
}
