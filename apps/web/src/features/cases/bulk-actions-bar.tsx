'use client';

import { CASE_PRIORITIES, CASE_TYPES, type SectionTreeDTO } from '@tmt/shared';
import { CASE_PRIORITY_LABELS, CASE_STATUS_LABELS } from '@/lib/labels';
import {
  Check,
  CheckCheck,
  ChevronDown,
  Move,
  Send,
  Tag,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { useId, useState } from 'react';
import { CasePriorityLabel } from '@/components/common/case-priority-label';
import { confirmAction } from '@/components/common/confirm-host';
import { useSectionOptions } from '@/components/common/section-tree';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { translateNow, useT } from '@/lib/i18n';
import { useBulkCases, type BulkCasesBody } from '@/services/library';
import { useTags } from '@/services/shared-steps';
import { pluralize } from '@/lib/format';
import { toId } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { EDITABLE_STATUSES } from './case-form-model';
import { matchLabel } from '@/components/common/combobox-select';
import { SelectionBar } from '@/components/common/list-controls';
import { UserSelect } from '@/components/common/user-select';
import { AddToCaseSet } from '@/features/case-sets/add-to-case-set';
import { ReviewerField } from './review-dialogs';
import { TagsInput } from './tags-input';

type BulkAction = BulkCasesBody extends infer B
  ? B extends { action: string }
    ? Omit<B, 'ids'>
    : never
  : never;

type BulkDialog = 'addTags' | 'removeTags' | 'submitReview' | 'assignOwner' | null;

const MENU_BUTTON = 'h-8 bg-card';

/** Actions on the selected cases: owner, move, status, priority, type, tags, review, delete. */
export function BulkActionsBar({
  suiteId,
  tree,
  ids,
  onDone,
}: {
  suiteId: number;
  tree: SectionTreeDTO | undefined;
  ids: number[];
  onDone: () => void;
}) {
  const t = useT();
  const { projectId, project, can } = useProject();
  const reviewGated = project.requireCaseReview && !can('reviewCases');
  const bulk = useBulkCases(projectId);
  const sectionOptions = useSectionOptions(tree, true);
  const [moveOpen, setMoveOpen] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [dialog, setDialog] = useState<BulkDialog>(null);
  const count = pluralize(ids.length, 'case');

  const run = async (
    action: BulkAction,
    message: string,
    skippedHint?: string,
    values?: Record<string, string>,
  ) => {
    try {
      const res = await bulk.mutateAsync({ suiteId, ids, ...action } as BulkCasesBody & {
        suiteId: number;
      });
      const skipped = ids.length - res.affected;
      notifySuccess(
        translateNow('{message} ({cases}).', {
          message: translateNow(message, values),
          cases: pluralize(res.affected, 'case'),
        }) +
          (skipped > 0 && skippedHint
            ? ` ${translateNow('{cases} {hint}.', { cases: pluralize(skipped, 'case'), hint: translateNow(skippedHint) })}`
            : ''),
      );
      onDone();
      return true;
    } catch (err) {
      notifyError(err, 'Bulk action failed');
      return false;
    }
  };

  return (
    <SelectionBar label={translateNow('{count} selected', { count })}>
      <Button
        size="sm"
        variant="outline"
        className={MENU_BUTTON}
        onClick={() => setDialog('assignOwner')}
      >
        <UserRound />

        {t('Assign owner')}
      </Button>
      <Popover
        open={moveOpen}
        onOpenChange={(o) => {
          setMoveOpen(o);
          if (o) setTarget(null);
        }}
      >
        <PopoverTrigger asChild>
          <Button size="sm" variant="outline" className={MENU_BUTTON}>
            <Move />

            {t('Move')}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[320px] p-3">
          <p className="mb-2 text-sm font-medium">{t('Target section')}</p>
          <Command filter={matchLabel} className="rounded-md border">
            <CommandInput placeholder={t('Search sections…')} autoFocus />
            <CommandList className="max-h-[220px]">
              <CommandEmpty>{t('No sections')}</CommandEmpty>
              {sectionOptions.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`opt:${o.value}`}
                  keywords={[o.label.trim()]}
                  onSelect={() => setTarget(o.value)}
                >
                  <span className="min-w-0 flex-1 truncate whitespace-pre">{o.label}</span>
                  <Check className={cn(target === o.value ? 'opacity-100' : 'opacity-0')} />
                </CommandItem>
              ))}
            </CommandList>
          </Command>
          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => setMoveOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button
              size="sm"
              disabled={target === null}
              loading={bulk.isPending}
              onClick={() => {
                setMoveOpen(false);
                void run({ action: 'move', sectionId: toId(target) }, 'Moved');
              }}
            >
              {t('Move {count}', { count })}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className={MENU_BUTTON}>
            {t('Status')}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {EDITABLE_STATUSES.map((s) => (
            <DropdownMenuItem
              key={s}
              disabled={s === 'ready' && reviewGated}
              onSelect={() =>
                void run({ action: 'setStatus', status: s }, 'Status set to {value}', undefined, {
                  value: translateNow(CASE_STATUS_LABELS[s]),
                })
              }
            >
              {CASE_STATUS_LABELS[s]}
            </DropdownMenuItem>
          ))}
          {reviewGated && (
            <DropdownMenuLabel className="max-w-[220px] text-xs font-normal whitespace-normal text-muted-foreground">
              {t('Ready needs a lead’s approval: use Review → Submit for review.')}
            </DropdownMenuLabel>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className={MENU_BUTTON}>
            {t('Priority')}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {CASE_PRIORITIES.map((p) => (
            <DropdownMenuItem
              key={p}
              onSelect={() =>
                void run(
                  { action: 'setPriority', priority: p },
                  'Priority set to {value}',
                  'already had it',
                  { value: translateNow(CASE_PRIORITY_LABELS[p]) },
                )
              }
            >
              <CasePriorityLabel priority={p} />
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className={MENU_BUTTON}>
            {t('Type')}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {CASE_TYPES.map((caseType) => (
            <DropdownMenuItem
              key={caseType}
              onSelect={() =>
                void run(
                  { action: 'setType', caseType: caseType },
                  'Type set to {value}',
                  undefined,
                  {
                    value: translateNow(caseType),
                  },
                )
              }
            >
              {caseType}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Not modal: the items open dialogs. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className={MENU_BUTTON}>
            <Tag />

            {t('Tags')}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog('addTags')}>
            {t('Add tags…')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog('removeTags')}>
            {t('Remove tags…')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className={MENU_BUTTON}>
            {t('Review')}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog('submitReview')}>
            <Send />

            {t('Submit for review…')}
          </DropdownMenuItem>
          {can('reviewCases') && (
            <DropdownMenuItem
              onSelect={() =>
                confirmAction({
                  title: translateNow('Approve {count}?', { count }),
                  message:
                    'Cases in review become Ready. Selected cases that are not in review are skipped.',
                  confirmLabel: 'Approve',
                  onConfirm: () => run({ action: 'approve' }, 'Approved', 'were not in review'),
                })
              }
            >
              <CheckCheck />

              {t('Approve')}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <AddToCaseSet suiteId={suiteId} ids={ids} onDone={onDone} className={MENU_BUTTON} />
      {can('deleteLibrary') && (
        <Button
          size="sm"
          variant="outline"
          className={cn(MENU_BUTTON, 'text-destructive hover:text-destructive')}
          onClick={() =>
            confirmAction({
              title: translateNow('Delete {count}?', { count }),
              message:
                'Deleted cases disappear from the library. Results already recorded in runs are kept.',
              confirmLabel: 'Delete',
              danger: true,
              onConfirm: () => run({ action: 'delete' }, 'Deleted'),
            })
          }
        >
          <Trash2 />

          {t('Delete')}
        </Button>
      )}
      <Button size="sm" variant="ghost" className="h-8" onClick={onDone}>
        <X />

        {t('Clear')}
      </Button>

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>
              {dialog === 'addTags'
                ? `Add tags to ${count}`
                : dialog === 'removeTags'
                  ? `Remove tags from ${count}`
                  : dialog === 'assignOwner'
                    ? t('Assign owner to {count}', { count })
                    : `Submit ${count} for review`}
            </DialogTitle>
          </DialogHeader>
          {(dialog === 'addTags' || dialog === 'removeTags') && (
            <BulkTagsForm
              mode={dialog}
              loading={bulk.isPending}
              onCancel={() => setDialog(null)}
              onSubmit={async (tags) => {
                const ok =
                  dialog === 'addTags'
                    ? await run({ action: 'addTags', tags }, 'Tags added', 'already had them')
                    : await run(
                        { action: 'removeTags', tags },
                        'Tags removed',
                        'did not have them',
                      );
                if (ok) setDialog(null);
              }}
            />
          )}
          {dialog === 'assignOwner' && (
            <BulkOwnerForm
              loading={bulk.isPending}
              onCancel={() => setDialog(null)}
              onSubmit={async (ownerId) => {
                const ok = await run(
                  { action: 'setOwner', ownerId },
                  ownerId === null ? 'Owner cleared' : 'Owner assigned',
                  'already had this owner',
                );
                if (ok) setDialog(null);
              }}
            />
          )}
          {dialog === 'submitReview' && (
            <BulkSubmitReviewForm
              loading={bulk.isPending}
              onCancel={() => setDialog(null)}
              onSubmit={async (reviewerId) => {
                const ok = await run(
                  { action: 'submitReview', reviewerId },
                  'Submitted for review',
                  'were skipped (already in review or deprecated)',
                );
                if (ok) setDialog(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </SelectionBar>
  );
}

function BulkTagsForm({
  mode,
  loading,
  onCancel,
  onSubmit,
}: {
  mode: 'addTags' | 'removeTags';
  loading: boolean;
  onCancel: () => void;
  onSubmit: (tags: string[]) => Promise<void>;
}) {
  const t = useT();
  const { projectId } = useProject();
  const suggestions = useTags(projectId);
  const [tags, setTags] = useState<string[]>([]);
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={id}>{t('Tags')}</Label>
        <TagsInput
          id={id}
          aria-describedby={`${id}-description`}
          value={tags}
          onChange={setTags}
          suggestions={(suggestions.data ?? []).map((tag) => tag.tag)}
          maxTags={30}
          autoFocus
        />
        <p id={`${id}-description`} className="text-xs text-muted-foreground">
          {mode === 'addTags'
            ? t('Added to every selected case (a case keeps at most 30 tags)')
            : t('Removed from every selected case that has them')}
        </p>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button
          type="button"
          variant={mode === 'removeTags' ? 'destructive' : 'default'}
          disabled={tags.length === 0}
          loading={loading}
          onClick={() => void onSubmit(tags)}
        >
          {mode === 'addTags' ? t('Add tags') : t('Remove tags')}
        </Button>
      </DialogFooter>
    </div>
  );
}

function BulkOwnerForm({
  loading,
  onCancel,
  onSubmit,
}: {
  loading: boolean;
  onCancel: () => void;
  onSubmit: (ownerId: number | null) => Promise<void>;
}) {
  const t = useT();
  const { projectId } = useProject();
  const [owner, setOwner] = useState<number | null>(null);
  const id = useId();
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={id}>{t('Owner')}</Label>
        <UserSelect
          id={id}
          projectId={projectId}
          value={owner}
          onChange={setOwner}
          roles={['tester', 'lead']}
          clearable={false}
        />
        <p className="text-xs text-muted-foreground">
          {t('The owner answers for the case. “Clear owner” leaves the cases without one.')}
        </p>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={() => void onSubmit(null)}
        >
          {t('Clear owner')}
        </Button>
        <Button
          type="button"
          disabled={owner === null}
          loading={loading}
          onClick={() => void onSubmit(owner)}
        >
          <UserRound />

          {t('Assign owner')}
        </Button>
      </DialogFooter>
    </div>
  );
}

function BulkSubmitReviewForm({
  loading,
  onCancel,
  onSubmit,
}: {
  loading: boolean;
  onCancel: () => void;
  onSubmit: (reviewerId: number | null) => Promise<void>;
}) {
  const t = useT();
  const [reviewer, setReviewer] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {t(
          'Draft and Ready cases go to the review queue; cases already in review or deprecated are skipped.',
        )}
      </p>
      <ReviewerField value={reviewer} onChange={setReviewer} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('Cancel')}
        </Button>
        <Button type="button" loading={loading} onClick={() => void onSubmit(toId(reviewer))}>
          <Send />

          {t('Submit for review')}
        </Button>
      </DialogFooter>
    </div>
  );
}
