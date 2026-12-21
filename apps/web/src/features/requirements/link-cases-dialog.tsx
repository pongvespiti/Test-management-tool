'use client';

import { CASE_SEARCH_MIN_LENGTH, type RequirementDTO } from '@tmt/shared';
import { useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { SearchInput } from '@/components/common/list-controls';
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
import { pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { useCaseSearch } from '@/services/library';
import { useAddCasesToRequirements, useSetRequirementCases } from '@/services/requirements';
import { useDebouncedValue } from '@/hooks/use-debounce';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { ClearButton } from '@/components/common/clear-button';

interface Picked {
  id: number;
  displayId: string;
  title: string;
}

/** Dialog that picks library cases (search by title or code) and hands their ids to `onSubmit`. */
function CasePickerDialog({
  title,
  description,
  initial,
  saving,
  submitLabel,
  emptyText,
  onSubmit,
  onClose,
}: {
  title: string;
  description: string;
  initial: Picked[];
  saving: boolean;
  submitLabel: string;
  emptyText: string;
  onSubmit: (caseIds: number[]) => void;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const [text, setText] = useState('');
  const search = useCaseSearch(projectId, useDebouncedValue(text, 250), 'link');
  const [picked, setPicked] = useState<Map<number, Picked>>(
    () => new Map(initial.map((c) => [c.id, c])),
  );

  const toggle = (c: Picked, on: boolean) =>
    setPicked((prev) => {
      const next = new Map(prev);
      if (on) next.set(c.id, c);
      else next.delete(c.id);
      return next;
    });

  const hits = search.data?.items ?? [];
  const searched = text.trim().length >= CASE_SEARCH_MIN_LENGTH;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <SearchInput
            aria-label={t('Search cases')}
            placeholder={t('Search cases by title or code')}
            value={text}
            onValueChange={setText}
          />
          {searched ? (
            hits.length === 0 && !search.isFetching ? (
              <p className="text-sm text-muted-foreground">{t('No cases match.')}</p>
            ) : (
              <ul
                aria-label={t('Search results')}
                className="flex max-h-56 flex-col overflow-auto rounded-lg border"
              >
                {hits.map((h) => (
                  <li key={h.id} className="border-b last:border-b-0">
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted">
                      <Checkbox
                        checked={picked.has(h.id)}
                        onCheckedChange={(v) =>
                          toggle({ id: h.id, displayId: h.displayId, title: h.title }, v === true)
                        }
                        aria-label={`${h.displayId} ${h.title}`}
                      />
                      <MonoId>{h.displayId}</MonoId>
                      <span className="min-w-0 flex-1 truncate">{h.title}</span>
                      <span className="text-muted-foreground">{h.suiteName}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('Type at least {CASE_SEARCH_MIN_LENGTH} characters to search.', {
                CASE_SEARCH_MIN_LENGTH,
              })}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{t('Linked ({size})', { size: picked.size })}</h3>
            {picked.size === 0 ? (
              <p className="text-sm text-muted-foreground">{emptyText}</p>
            ) : (
              <ul aria-label={t('Linked cases')} className="flex flex-wrap gap-2">
                {[...picked.values()].map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center gap-1.5 rounded-full border bg-muted/40 py-0.5 pr-1 pl-3 text-sm"
                  >
                    <MonoId>{c.displayId}</MonoId>
                    <span className="max-w-48 truncate">{c.title}</span>
                    <ClearButton
                      label={t('Unlink {displayId}', { displayId: c.displayId })}
                      onClick={() => toggle(c, false)}
                      className="size-5 rounded-full"
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => onSubmit([...picked.keys()])} loading={saving}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Choose the cases linked to a requirement. Cases that only cite the key in their References stay
 * as they are and are not listed here.
 */
export function LinkCasesDialog({
  requirement,
  onClose,
}: {
  requirement: RequirementDTO;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const save = useSetRequirementCases(projectId);

  const submit = async (caseIds: number[]) => {
    try {
      await save.mutateAsync({ requirementId: requirement.id, caseIds });
      notifySuccess(translateNow('Cases of {key} saved.', { key: requirement.key }));
      onClose();
    } catch (err) {
      notifyError(err, 'Could not link the cases');
    }
  };

  return (
    <CasePickerDialog
      title={t('Link cases to {key}', { key: requirement.key })}
      description={t(
        'Search the library by title or code and tick the cases that test this requirement.',
      )}
      initial={requirement.cases
        .filter((c) => c.via !== 'refs')
        .map((c) => ({ id: c.id, displayId: c.displayId, title: c.title }))}
      saving={save.isPending}
      submitLabel={t('Save links')}
      emptyText={t('No cases linked.')}
      onSubmit={(ids) => void submit(ids)}
      onClose={onClose}
    />
  );
}

/** Link the picked cases to every selected requirement (the cases already linked stay). */
export function BulkLinkCasesDialog({
  requirementIds,
  onClose,
  onDone,
}: {
  requirementIds: number[];
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const save = useAddCasesToRequirements(projectId);

  const submit = async (caseIds: number[]) => {
    try {
      await save.mutateAsync({ requirementIds, caseIds });
      notifySuccess(
        translateNow('{cases} linked to {requirements}.', {
          cases: pluralize(caseIds.length, 'case'),
          requirements: pluralize(requirementIds.length, 'requirement'),
        }),
      );
      onDone();
    } catch (err) {
      notifyError(err, 'Could not link the cases');
    }
  };

  return (
    <CasePickerDialog
      title={t('Link cases to {requirements}', {
        requirements: pluralize(requirementIds.length, 'requirement'),
      })}
      description={t(
        'Tick the cases that test every selected requirement. Cases already linked to them stay linked.',
      )}
      initial={[]}
      saving={save.isPending}
      submitLabel={t('Link cases')}
      emptyText={t('No cases picked.')}
      onSubmit={(ids) => void submit(ids)}
      onClose={onClose}
    />
  );
}
