'use client';

import type { CatalogSetDetailDTO } from '@tmt/shared';
import { ArrowRight, Plus } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ErrorAlert, QueryState } from '@/components/common/error-alert';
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
import { RememberOpener, useRestoreFocus } from '@/components/ui/restore-focus';
import { useT, type TFunction } from '@/lib/i18n';
import { useRefreshCatalog } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { SetLabelPill } from '../set-label-pill';
import { AfterSave } from './after-save';
import { isInPicker } from './function-picker';
import { FieldName, PointCard } from './point-card';
import { reviewModeOf, type ReviewMode } from './review-form';
import { ReviewNotices, WarningNotice } from './review-notices';
import { usersName } from './review-texts';
import { SetIdsLine, SetUsers } from './set-head';
import { useReview } from './use-review';
import { useSetAsSeen } from './use-set-as-seen';

const WIDTH = 'sm:max-w-[760px]';

/** The set a menu was opened for, with the class it belongs to. */
export interface OpenedSet {
  setId: number;
  /** Class code; named when no class uses the set now. */
  code: string;
  modelId: number;
}

function titleOf(mode: ReviewMode, set: CatalogSetDetailDTO | null, code: string, t: TFunction) {
  const name = (set && usersName(set)) ?? null;
  if (mode === 'edit') return t('Edit change points: {name}', { name: name ?? code });
  return name || !set
    ? t('Change {name} to Final', { name: name ?? code })
    : t('Change a previous set of {code} to Final', { code });
}

/** Change to Final and Edit change points (picture 3b). `mode` = what the menu offered. */
export function ReviewDialog({
  opened,
  mode,
  onClose,
}: {
  opened: OpenedSet;
  mode: ReviewMode;
  onClose: () => void;
}) {
  const t = useT();
  const { query, seen, now, setSeen } = useSetAsSeen(opened.setId);
  const maxPoints = useOptions().data?.limits.catalog.maxChangePoints;
  // Decided once, by the set the dialog opened with: a 409 changes the mode inside the form.
  const [fits, setFits] = useState<boolean | null>(null);
  if (seen && fits === null) setFits(reviewModeOf(seen) === mode);
  // The form takes the place of the dialog that loads the set, so that one is not its opener.
  const restore = useRestoreFocus();
  const refresh = useRefreshCatalog();
  /** Of the notice: the page behind it offered something that is no longer possible. */
  const close = () => {
    if (fits === false) refresh();
    onClose();
  };

  return (
    <>
      <RememberOpener remember={restore.remember} />
      {seen && maxPoints !== undefined && fits ? (
        <ReviewForm
          opened={opened}
          openedMode={mode}
          seen={seen}
          now={now}
          setSeen={setSeen}
          maxPoints={maxPoints}
          onClose={onClose}
          onCloseAutoFocus={restore.onCloseAutoFocus}
        />
      ) : (
        <Dialog open onOpenChange={(open) => !open && close()}>
          <DialogContent className={WIDTH}>
            <DialogHeader>
              <DialogTitle>{titleOf(mode, null, opened.code, t)}</DialogTitle>
              <DialogDescription className="sr-only">
                {t('What changed in the unit while the set was Develop.')}
              </DialogDescription>
            </DialogHeader>
            {seen && maxPoints !== undefined ? (
              <WarningNotice
                title={t('Somebody else changed this record')}
                text={t(
                  'This cannot be done with the set any more. Close this and look at it again.',
                )}
              />
            ) : (
              <QueryState query={{ ...query, isPending: query.isFetching }}>{null}</QueryState>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function ReviewForm({
  opened,
  openedMode,
  seen,
  now,
  setSeen,
  maxPoints,
  onClose,
  onCloseAutoFocus,
}: {
  opened: OpenedSet;
  openedMode: ReviewMode;
  seen: CatalogSetDetailDTO;
  now: CatalogSetDetailDTO | undefined;
  setSeen: (set: CatalogSetDetailDTO) => void;
  maxPoints: number;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const t = useT();
  const id = useId();
  const maxReason = useOptions().data?.limits.catalog.maxReason;
  const addButton = useRef<HTMLButtonElement>(null);
  const review = useReview({
    code: opened.code,
    opened: seen,
    openedMode,
    now,
    setSeen,
    maxPoints,
    onClose,
  });
  const { form, mode } = review;
  const editing = mode === 'edit';

  return (
    <Dialog open onOpenChange={(open) => !open && review.requestClose()}>
      <DialogContent
        className={WIDTH}
        onOpenAutoFocus={(e) => {
          // Not the button that removes the first point.
          e.preventDefault();
          const content = e.currentTarget as HTMLElement;
          (content.querySelector('textarea') ?? addButton.current)?.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={(e) => isInPicker(e.target) && e.preventDefault()}
      >
        <DialogHeader className="gap-2.5 text-left">
          <DialogTitle className="pr-6">{titleOf(mode, seen, opened.code, t)}</DialogTitle>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
            <SetIdsLine set={seen} />
            <span className="flex items-center gap-2">
              <SetLabelPill label={seen.label} />
              {!editing && (
                <>
                  <ArrowRight className="size-4" aria-label={t('changes to')} />
                  <SetLabelPill label="final" />
                </>
              )}
            </span>
          </div>
          <DialogDescription asChild>
            <div className="flex flex-wrap gap-x-1 gap-y-1.5 text-sm text-muted-foreground">
              <SetUsers set={seen} />
              <p>{t('What changed in the unit while it was Develop?')}</p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex min-w-0 flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (review.canSave) review.submit();
          }}
        >
          {form.points.map((point, i) => (
            <PointCard
              key={point.key}
              point={point}
              n={i + 1}
              modelId={opened.modelId}
              review={review}
              onRemove={() => {
                // At once, so that the button is on again when the list was full.
                flushSync(() => review.removePoint(point.key));
                // The card with the pressed button is gone.
                addButton.current?.focus();
              }}
            />
          ))}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Button
              ref={addButton}
              type="button"
              variant="outline"
              disabled={form.points.length >= maxPoints}
              onClick={review.addPoint}
            >
              <Plus /> {t('Add change point')}
            </Button>
            <label
              className={`flex min-h-8 items-center gap-2 text-sm ${form.points.length > 0 ? 'text-muted-foreground' : ''}`}
            >
              <Checkbox
                checked={form.nothingChanged}
                // With a change point something did change.
                disabled={form.points.length > 0}
                onCheckedChange={(on) => review.setNothingChanged(on === true)}
              />
              {t('Nothing changed in the unit')}
            </label>
          </div>
          {form.points.length >= maxPoints && (
            <p className="text-[13px] text-muted-foreground">
              {t('At most {n} change points', { n: maxPoints })}
            </p>
          )}
          {editing && (
            <div className="flex flex-col gap-1.5">
              <FieldName htmlFor={`${id}-reason`} required>
                {t('Reason for the edit')}
              </FieldName>
              <Input
                id={`${id}-reason`}
                required
                autoComplete="off"
                maxLength={maxReason}
                value={form.reason}
                onChange={(e) => review.setReason(e.currentTarget.value)}
              />
            </div>
          )}
          <AfterSave form={form} functions={review.functions} />
          <ReviewNotices review={review} seen={seen} now={now} />
          <ErrorAlert
            title={t('Could not load the functions')}
            error={review.functionsError}
            onRetry={review.reloadFunctions}
          />
          <ErrorAlert title={t('Could not save the change points')} error={review.failure} />
          <DialogFooter className="sm:items-center">
            <p
              id={`${id}-missing`}
              role="status"
              className="mr-auto text-[13px] text-muted-foreground [overflow-wrap:anywhere]"
            >
              {!review.conflict && review.missing}
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={review.saving}
              onClick={review.requestClose}
            >
              {t('Cancel')}
            </Button>
            <Button
              type="submit"
              loading={review.saving && !review.conflict}
              disabled={!review.canSave}
              aria-describedby={`${id}-missing`}
            >
              {editing ? t('Save change points') : t('Change to Final')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
