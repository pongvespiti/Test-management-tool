'use client';

import {
  isInactive,
  type DeviceLibrary,
  type LibraryItem,
  type LibraryType,
  type RenameEnvInput,
  type RenamePreviewDTO,
} from '@tmt/shared';
import {
  ArrowDown,
  ArrowUp,
  CornerDownRight,
  ArchiveRestore,
  Archive,
  ListTree,
  Palette,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useId, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { IconButton } from '@/components/common/icon-button';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { useT, translateNow } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { ApiError } from '@/services/client';
import {
  useDeviceLibrary,
  useNormalizeRuns,
  useRenameEnv,
  useRenamePreview,
  useSaveDeviceLibrary,
} from '@/services/device-library';
import { pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import {
  addItem,
  flattenLibrary,
  moveItem,
  moveUnder,
  removeItem,
  setItemColor,
  setItemNote,
  setItemRetired,
  setTypeColor,
  setTypeDetails,
  suggestTypes,
} from './device-library-model';
import { TypeDetailsDialog } from './type-details-dialog';
import { UnlistedValues } from './unlisted-values';

function TypeChip({ type }: { type: LibraryType | undefined }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md border bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
      style={type?.color ? { borderColor: type.color } : undefined}
    >
      {type?.color && (
        <span className="size-2 rounded-full" style={{ background: type.color }} aria-hidden />
      )}
      {type?.label ?? '?'}
    </span>
  );
}

/** Colour picker that saves once, when the picker closes (not on every drag step). */
function TypeColour({
  label,
  color,
  onPick,
}: {
  label: string;
  color: string | null;
  onPick: (color: string) => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="color"
      aria-label={t('Colour of {label}', { label })}
      className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
      value={draft ?? color ?? '#adb5bd'}
      onChange={(e) => setDraft(e.currentTarget.value)}
      onBlur={() => {
        if (draft !== null && draft !== color) onPick(draft);
        setDraft(null);
      }}
    />
  );
}

/** Type (with suggestions) and value of a new item. */
export function AddItemDialog({
  open,
  title,
  types,
  onClose,
  onAdd,
}: {
  open: boolean;
  title: string;
  /** Type labels to suggest, most likely first. */
  types: string[];
  onClose: () => void;
  onAdd: (typeLabel: string, value: string) => void;
}) {
  const t = useT();
  const id = useId();
  const [type, setType] = useState('');
  const [value, setValue] = useState('');
  const [shown, setShown] = useState(false);
  if (open !== shown) {
    setShown(open);
    setType(types[0] ?? '');
    setValue('');
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t(
              'The type becomes the item name in a run environment and a column of the Device under test table.',
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            onAdd(type, value);
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-type`}>{t('Type')}</Label>
            <Input
              id={`${id}-type`}
              list={`${id}-types`}
              placeholder={t('e.g. Unit model, Mobile, OS ver')}
              value={type}
              onChange={(e) => setType(e.currentTarget.value)}
            />
            <datalist id={`${id}-types`}>
              {types.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-value`}>{t('Value')}</Label>
            <Input
              id={`${id}-value`}
              autoFocus
              value={value}
              onChange={(e) => setValue(e.currentTarget.value)}
            />
          </div>
          <DialogFooter className="mt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" disabled={!type.trim() || !value.trim()}>
              {t('Add')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Choose a new parent: the top level or any item that is not the item itself or below it. */
function MoveUnderDialog({
  lib,
  item,
  onClose,
  onMove,
}: {
  lib: DeviceLibrary;
  item: LibraryItem | null;
  onClose: () => void;
  onMove: (parentId: string | null) => void;
}) {
  const t = useT();
  const [picked, setPicked] = useState('');
  const typeOf = (i: LibraryItem) => lib.types.find((type) => type.id === i.typeId)?.label ?? '';
  const choices = item
    ? flattenLibrary(lib).filter(({ item: i }) => moveUnder(lib, item.id, i.id) !== null)
    : [];
  return (
    <Dialog open={item !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{t('Move {value} under…', { value: item?.value })}</DialogTitle>
          <DialogDescription>{t('Its own items move with it.')}</DialogDescription>
        </DialogHeader>
        <RadioGroup
          value={picked}
          onValueChange={setPicked}
          className="max-h-[50vh] gap-1 overflow-auto"
        >
          <label className="flex items-center gap-2 text-sm">
            <RadioGroupItem value="@top" aria-label={t('Top level')} />

            {t('Top level')}
          </label>
          {choices.map(({ item: i, depth }) => (
            <label
              key={i.id}
              className="flex items-center gap-2 text-sm"
              style={{ paddingLeft: depth * 14 }}
            >
              <RadioGroupItem value={i.id} aria-label={`${typeOf(i)} ${i.value}`} />
              <span className="text-xs text-muted-foreground">{typeOf(i)}</span> {i.value}
            </label>
          ))}
        </RadioGroup>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={!picked} onClick={() => onMove(picked === '@top' ? null : picked)}>
            {t('Move')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Edit the note of one library item (free text, shown beside it in the tree). */
function NoteDialog({
  item,
  onClose,
  onSave,
}: {
  item: LibraryItem | null;
  onClose: () => void;
  onSave: (note: string) => void;
}) {
  const t = useT();
  const max = useOptions().data?.limits.maxLibraryNote;
  const [text, setText] = useState('');
  const [shown, setShown] = useState<LibraryItem | null>(null);
  if (item !== shown) {
    setShown(item);
    setText(item?.note ?? '');
  }
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{t('Note for {value}', { value: item?.value })}</DialogTitle>
          <DialogDescription>
            {t('Shown beside the item here, for example where the unit is kept or what it is for.')}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          aria-label={t('Note')}
          rows={4}
          maxLength={max}
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
        />
        {max !== undefined && (
          <p className="text-right text-xs text-muted-foreground">
            {text.length} / {max}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={max === undefined} onClick={() => onSave(text)}>
            {t('Save note')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type RenameTarget = { kind: 'list'; from: string } | { kind: 'value'; list: string; from: string };

const RENAME_ERRORS: Record<string, string> = {
  ENV_NAME_TAKEN: 'This name is already used',
  ENV_SAME_NAME: 'Type a different name',
};

/** Where a rename reaches inside the library: every item with the same type and value. */
function renameImpact(lib: DeviceLibrary, target: RenameTarget): string {
  const label = (s: string) => s.trim().toLowerCase();
  if (target.kind === 'list') {
    const type = lib.types.find((t) => label(t.label) === label(target.from));
    const count = lib.items.filter((i) => i.typeId === type?.id).length;
    return translateNow('“{name}” is the type of {items} in the library.', {
      name: target.from,
      items: pluralize(count, 'item'),
    });
  }
  const type = lib.types.find((t) => label(t.label) === label(target.list));
  const same = lib.items.filter(
    (i) => i.typeId === type?.id && label(i.value) === label(target.from),
  );
  const under = same.map(
    (i) => lib.items.find((p) => p.id === i.parentId)?.value ?? 'the top level',
  );
  return same.length > 1
    ? `“${target.from}” appears ${same.length} times in the library (under ${under.join(', ')}). All of them are renamed.`
    : `“${target.from}” appears once in the library (under ${under[0] ?? 'the top level'}).`;
}

/** The warning above the new name: what else the rename changes. */
function RenameImpact({
  description,
  preview,
}: {
  description: string;
  preview: RenamePreviewDTO | undefined;
}) {
  const t = useT();
  return (
    <p role="note" className="rounded-md bg-muted px-3 py-2 text-sm">
      {description}{' '}
      {preview === undefined
        ? t('Counting runs…')
        : t('It is used in {runs}, which are changed too.', {
            runs: pluralize(preview.runs, 'run'),
          })}
      {preview !== undefined && preview.skippedRuns > 0 && (
        <>
          {' '}
          {pluralize(preview.skippedRuns, 'run')}{' '}
          {t('of completed test plans stay as signed; reopen the plan first to change them.')}
        </>
      )}
    </p>
  );
}

/** Renames a type or a value on the server: the library, every run, suite templates and views. */
function RenameDialog({
  projectId,
  library,
  target,
  onClose,
}: {
  projectId: number;
  library: DeviceLibrary;
  target: RenameTarget | null;
  onClose: () => void;
}) {
  const t = useT();
  const rename = useRenameEnv(projectId);
  const preview = useRenamePreview(projectId, target);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<RenameTarget | null>(null);
  if (target !== shown) {
    setShown(target);
    setText(target?.from ?? '');
    setError(null);
  }
  const title =
    target?.kind === 'value'
      ? `Rename “${target.from}” in ${target.list}`
      : `Rename type “${target?.from ?? ''}”`;

  const submit = async () => {
    if (!target) return;
    const body: RenameEnvInput =
      target.kind === 'list'
        ? { kind: 'list', from: target.from, to: text }
        : { kind: 'value', list: target.list, from: target.from, to: text };
    try {
      const r = await rename.mutateAsync(body);
      notifySuccess(
        'Renamed',
        translateNow('{runs}, {suites} and {views} updated.', {
          runs: pluralize(r.updatedRuns, 'run'),
          suites: pluralize(r.updatedSuites, 'suite template'),
          views: pluralize(r.updatedViews, 'saved view'),
        }),
      );
      onClose();
    } catch (err) {
      if (err instanceof ApiError && RENAME_ERRORS[err.code]) {
        setError(RENAME_ERRORS[err.code]!);
        return;
      }
      notifyError(err, 'Could not rename');
    }
  };

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t(
              'The new name is also written into existing runs (not those of completed test plans), suite environment templates and saved summary views.',
            )}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <RenameImpact description={renameImpact(library, target)} preview={preview.data} />
        )}
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Input
            aria-label={t('New name')}
            aria-invalid={error !== null}
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.currentTarget.value);
              setError(null);
            }}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" disabled={!text.trim() || rename.isPending}>
              {t('Rename')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The device library: typed items in a tree (Type → Unit model → SW ID, Platform → Mobile → OS
 * ver, Adapter type → Adapter FW …). Any item can sit under any item. Runs pick their environment
 * from it; values typed outside it are listed below for a lead to add or map.
 */
export function DeviceLibraryPanel() {
  const t = useT();
  const { projectId, can } = useProject();
  const query = useDeviceLibrary(projectId);
  const save = useSaveDeviceLibrary(projectId);
  const tidy = useNormalizeRuns(projectId);
  const editable = can('manageDimensions');
  const lib = query.data ?? { types: [], items: [] };
  const [adding, setAdding] = useState<{ parentId: string | null; title: string } | null>(null);
  const [moving, setMoving] = useState<LibraryItem | null>(null);
  const [noting, setNoting] = useState<LibraryItem | null>(null);
  const [renaming, setRenaming] = useState<RenameTarget | null>(null);
  const [detailing, setDetailing] = useState<LibraryType | null>(null);
  const typeOf = (i: LibraryItem) => lib.types.find((type) => type.id === i.typeId);

  const commit = async (next: DeviceLibrary | null, refused?: string) => {
    if (!next) {
      if (refused) notifyError(new Error(refused), 'Not possible');
      return;
    }
    try {
      await save.mutateAsync(next);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'LIBRARY_CHANGED') {
        void query.refetch();
        notifyError(error, 'Reloaded the library');
        return;
      }
      notifyError(error, 'Could not save the library');
    }
  };

  const runTidy = async () => {
    try {
      const r = await tidy.mutateAsync();
      notifySuccess(
        'Runs tidied',
        translateNow('{runs} respelled.', { runs: pluralize(r.updatedRuns, 'run') }),
      );
    } catch (error) {
      notifyError(error, 'Could not tidy the runs');
    }
  };

  const rows = flattenLibrary(lib);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm text-muted-foreground">
          {t(
            'Units, adapters, phones and their versions as a tree — put any item under any item. Runs pick their environment from here; lab devices take their model from here.',
          )}
        </p>
        {editable && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => void runTidy()}
              disabled={lib.items.length === 0 || tidy.isPending}
            >
              {t('Tidy existing runs')}
            </Button>
            <Button onClick={() => setAdding({ parentId: null, title: 'Add item' })}>
              <Plus /> {t('Add item')}
            </Button>
          </div>
        )}
      </div>
      <QueryState query={query}>
        {rows.length === 0 ? (
          <EmptyState
            icon={<ListTree className="size-6" strokeWidth={1.6} />}
            title={t('No items yet')}
            description={t(
              'Add a top-level item such as Type RA, Platform Android or Adapter type Gen 2, then add items under it.',
            )}
          />
        ) : (
          <Card className="gap-0 p-2">
            <ul role="tree" aria-label={t('Device library')} className="flex flex-col">
              {rows.map(({ item, depth }) => {
                const type = typeOf(item);
                const hasChildren = lib.items.some((i) => i.parentId === item.id);
                const retired = item.retired === true;
                const dimmed = isInactive(lib, item.id);
                return (
                  <li
                    key={item.id}
                    role="treeitem"
                    aria-level={depth}
                    aria-selected={false}
                    aria-label={`${type?.label ?? ''} ${item.value}`}
                    className={`group flex items-center gap-2 rounded-md py-1 pr-1 hover:bg-muted/50 ${dimmed ? 'opacity-60' : ''}`}
                    style={{ paddingLeft: 8 + (depth - 1) * 22 }}
                  >
                    {depth > 1 && (
                      <CornerDownRight className="size-3.5 text-muted-foreground" aria-hidden />
                    )}
                    <TypeChip type={type} />
                    <span className="text-sm font-medium">{item.value}</span>
                    {retired && (
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                        {t('Retired')}
                      </span>
                    )}
                    {item.note && (
                      <span
                        className="min-w-0 truncate text-xs text-muted-foreground"
                        title={item.note}
                      >
                        {item.note}
                      </span>
                    )}
                    {editable && (
                      <span className="ml-auto flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                        <TypeColour
                          label={t('value {value}', { value: item.value })}
                          color={item.color ?? type?.color ?? null}
                          onPick={(c) => void commit(setItemColor(lib, item.id, c))}
                        />
                        {item.color && (
                          <IconButton
                            label={t('Use the type colour for {value}', { value: item.value })}
                            onClick={() => void commit(setItemColor(lib, item.id, null))}
                          >
                            <Palette />
                          </IconButton>
                        )}
                        <IconButton
                          label={t('Add under {value}', { value: item.value })}
                          onClick={() =>
                            setAdding({ parentId: item.id, title: `Add under ${item.value}` })
                          }
                        >
                          <Plus />
                        </IconButton>
                        <IconButton
                          label={t('Rename {value}', { value: item.value })}
                          onClick={() =>
                            setRenaming({
                              kind: 'value',
                              list: type?.label ?? '',
                              from: item.value,
                            })
                          }
                        >
                          <Pencil />
                        </IconButton>
                        <IconButton
                          label={retired ? `Restore ${item.value}` : `Retire ${item.value}`}
                          title={
                            retired
                              ? t('Offer it again in Pick from library and suggestions')
                              : t(
                                  'Hide it and the items under it from Pick from library and suggestions. Runs that already use it stay valid.',
                                )
                          }
                          onClick={() => void commit(setItemRetired(lib, item.id, !retired))}
                        >
                          {retired ? <ArchiveRestore /> : <Archive />}
                        </IconButton>
                        <IconButton
                          label={t('Edit note of {value}', { value: item.value })}
                          onClick={() => setNoting(item)}
                        >
                          <StickyNote />
                        </IconButton>
                        <IconButton
                          label={t('Move {value} up', { value: item.value })}
                          onClick={() => void commit(moveItem(lib, item.id, 'up'))}
                        >
                          <ArrowUp />
                        </IconButton>
                        <IconButton
                          label={t('Move {value} down', { value: item.value })}
                          onClick={() => void commit(moveItem(lib, item.id, 'down'))}
                        >
                          <ArrowDown />
                        </IconButton>
                        <IconButton
                          label={t('Move {value} under…', { value: item.value })}
                          onClick={() => setMoving(item)}
                        >
                          <CornerDownRight />
                        </IconButton>
                        <IconButton
                          label={t('Delete {value}', { value: item.value })}
                          tone="danger"
                          disabled={hasChildren}
                          title={hasChildren ? t('Delete or move its items first') : undefined}
                          onClick={() => void commit(removeItem(lib, item.id))}
                        >
                          <Trash2 />
                        </IconButton>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {lib.types.length > 0 && (
          <section aria-label={t('Types')} className="mt-6 flex flex-col gap-2">
            <h2 className="text-sm font-semibold">{t('Types')}</h2>
            <div className="flex flex-wrap gap-2">
              {lib.types.map((type) => (
                <span
                  key={type.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-2 py-1 text-sm"
                >
                  {editable ? (
                    <TypeColour
                      label={type.label}
                      color={type.color}
                      onPick={(c) => void commit(setTypeColor(lib, type.id, c))}
                    />
                  ) : (
                    type.color && (
                      <span className="size-2.5 rounded-full" style={{ background: type.color }} />
                    )
                  )}
                  {type.label}
                  {type.group && <span className="text-muted-foreground">· {type.group}</span>}
                  {editable && (
                    <>
                      <IconButton
                        label={t('Rename type {label}', { label: type.label })}
                        onClick={() => setRenaming({ kind: 'list', from: type.label })}
                      >
                        <Pencil />
                      </IconButton>
                      <IconButton
                        label={t('Group and header colour of {label}', { label: type.label })}
                        onClick={() => setDetailing(type)}
                      >
                        <Palette />
                      </IconButton>
                    </>
                  )}
                </span>
              ))}
            </div>
          </section>
        )}

        <UnlistedValues library={lib} editable={editable} />
      </QueryState>

      <AddItemDialog
        open={adding !== null}
        title={adding?.title ?? ''}
        types={adding ? suggestTypes(lib, adding.parentId) : []}
        onClose={() => setAdding(null)}
        onAdd={(typeLabel, value) => {
          if (!adding) return;
          void commit(addItem(lib, { parentId: adding.parentId, typeLabel, value }));
          setAdding(null);
        }}
      />
      <MoveUnderDialog
        lib={lib}
        item={moving}
        onClose={() => setMoving(null)}
        onMove={(parentId) => {
          if (moving) void commit(moveUnder(lib, moving.id, parentId), 'Cannot move it there');
          setMoving(null);
        }}
      />
      <NoteDialog
        item={noting}
        onClose={() => setNoting(null)}
        onSave={(note) => {
          if (noting) void commit(setItemNote(lib, noting.id, note));
          setNoting(null);
        }}
      />
      <TypeDetailsDialog
        type={detailing}
        onClose={() => setDetailing(null)}
        onSave={(details) => {
          if (detailing) void commit(setTypeDetails(lib, detailing.id, details));
          setDetailing(null);
        }}
      />
      <RenameDialog
        projectId={projectId}
        library={lib}
        target={renaming}
        onClose={() => setRenaming(null)}
      />
    </>
  );
}
