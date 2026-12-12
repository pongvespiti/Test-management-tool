'use client';

import { CASE_PRIORITIES, type CasePriority, type RunDTO, type SectionNode } from '@tmt/shared';
import { CASE_PRIORITY_LABELS, CASE_STATUS_LABELS } from '@/lib/labels';
import { Info } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CaseSetField } from '@/features/case-sets/case-set-field';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useT, translateNow } from '@/lib/i18n';
import { useAddRunCases } from '@/services/automation';
import { useSectionTree } from '@/services/library';
import { useTags } from '@/services/shared-steps';
import { pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { MultiSelect, type MultiOption } from '@/components/common/multi-select';

type ReviewStatus = 'draft' | 'in_review' | 'ready';
const REVIEW_STATUSES: ReviewStatus[] = ['ready', 'in_review', 'draft'];

/** Sections of the tree in display order, indented by depth, with their case counts. */
export function flattenSections(nodes: SectionNode[], depth = 0, out: MultiOption[] = []) {
  for (const n of nodes) {
    out.push({
      value: String(n.id),
      label: `${'   '.repeat(depth)}${n.code ? `${n.code} · ${n.name}` : n.name}`,
      hint: n.totalCount,
    });
    flattenSections(n.children, depth + 1, out);
  }
  return out;
}

function AddCasesForm({ run, onDone }: { run: RunDTO; onDone: () => void }) {
  const t = useT();
  const { projectId } = useProject();
  const id = useId();
  const tree = useSectionTree(projectId, run.suite.id);
  const tags = useTags(projectId);
  const add = useAddRunCases(projectId);
  const [caseSetId, setCaseSetId] = useState<string | null>(null);
  const [sectionIds, setSectionIds] = useState<string[]>([]);
  const [priorities, setPriorities] = useState<CasePriority[]>([]);
  const [tagValues, setTagValues] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<ReviewStatus[]>(['ready']);

  const sectionOptions = useMemo(() => flattenSections(tree.data?.sections ?? []), [tree.data]);
  const tagOptions = useMemo(
    () => (tags.data ?? []).map((tag) => ({ value: tag.tag, label: `${tag.tag} (${tag.count})` })),
    [tags.data],
  );

  const submit = async () => {
    try {
      const res = await add.mutateAsync({
        runId: run.id,
        ...(caseSetId !== null && { caseSetId: Number(caseSetId) }),
        ...(sectionIds.length > 0 && { sectionIds: sectionIds.map(Number) }),
        ...(priorities.length > 0 && { priorities }),
        ...(tagValues.length > 0 && { tags: tagValues }),
        caseStatuses: statuses,
      });
      if (res.added === 0)
        notifySuccess('No new cases matched — every matching case is already in the run.');
      else
        notifySuccess(
          translateNow('{cases} added to run {code}.', {
            cases: pluralize(res.added, 'case'),
            code: run.code,
          }),
        );
      onDone();
    } catch (err) {
      notifyError(err, 'Could not add the cases');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Alert variant="info">
        <Info />
        <AlertDescription>
          <p>
            {t('Cases come from suite')} <strong>{run.suite.name}</strong>{' '}
            {t(
              'and are appended in library order. Cases already in this run are skipped. Empty filters include everything.',
            )}
          </p>
        </AlertDescription>
      </Alert>
      {tree.isError && <ErrorAlert error={tree.error} onRetry={() => void tree.refetch()} />}
      <div className="grid gap-2">
        <Label htmlFor={`${id}-set`}>{t('Case set')}</Label>
        <CaseSetField
          id={`${id}-set`}
          projectId={projectId}
          suiteId={run.suite.id}
          value={caseSetId}
          onChange={setCaseSetId}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-sections`}>{t('Sections')}</Label>
        <MultiSelect
          id={`${id}-sections`}
          aria-describedby={`${id}-sections-hint`}
          placeholder={t('All sections')}
          emptyText={t('No sections')}
          options={sectionOptions}
          value={sectionIds}
          onChange={setSectionIds}
          disabled={tree.isPending}
        />
        <p id={`${id}-sections-hint`} className="text-xs text-muted-foreground">
          {t('Includes their sub-sections')}
        </p>
      </div>
      <div className="grid gap-2">
        <p id={`${id}-priority`} className="text-sm font-medium">
          {t('Priority')}
        </p>
        <ToggleGroup
          type="multiple"
          variant="outline"
          size="sm"
          aria-labelledby={`${id}-priority`}
          value={priorities}
          onValueChange={(v) => setPriorities(v as CasePriority[])}
          className="flex-wrap"
        >
          {CASE_PRIORITIES.map((p) => (
            <ToggleGroupItem key={p} value={p} className="px-3">
              {CASE_PRIORITY_LABELS[p]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-tags`}>{t('Tags')}</Label>
        <MultiSelect
          id={`${id}-tags`}
          aria-describedby={`${id}-tags-hint`}
          placeholder={t('Any tag')}
          emptyText={t('No tags in this project')}
          options={tagOptions}
          value={tagValues}
          onChange={setTagValues}
          maxValues={30}
          disabled={tags.isPending}
        />
        <p id={`${id}-tags-hint`} className="text-xs text-muted-foreground">
          {t('Cases with at least one of these tags')}
        </p>
      </div>
      <div className="grid gap-1.5">
        <p id={`${id}-status`} className="text-sm font-medium">
          {t('Review status')}
        </p>
        <p className="text-xs text-muted-foreground">
          {t('Only ready cases are normally executed')}
        </p>
        <div role="group" aria-labelledby={`${id}-status`} className="mt-1 flex flex-wrap gap-4">
          {REVIEW_STATUSES.map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm">
              <Checkbox
                aria-label={CASE_STATUS_LABELS[s]}
                checked={statuses.includes(s)}
                onCheckedChange={(c) =>
                  setStatuses((cur) =>
                    c === true
                      ? REVIEW_STATUSES.filter((x) => x === s || cur.includes(x))
                      : cur.filter((x) => x !== s),
                  )
                }
              />
              {CASE_STATUS_LABELS[s]}
            </label>
          ))}
        </div>
      </div>
      <DialogFooter className="mt-1">
        <Button variant="outline" onClick={onDone}>
          {t('Cancel')}
        </Button>
        <Button
          onClick={() => void submit()}
          loading={add.isPending}
          disabled={statuses.length === 0}
        >
          {t('Add cases')}
        </Button>
      </DialogFooter>
    </div>
  );
}

/**
 * Adds library cases of the run's suite (snapshots) to the run. Filters are ANDed; cases already in
 * the run are skipped by the server.
 */
export function AddCasesDialog({
  open,
  run,
  onClose,
}: {
  open: boolean;
  run: RunDTO;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle>{t('Add cases to {code}', { code: run.code })}</DialogTitle>
        </DialogHeader>
        {open && <AddCasesForm run={run} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
