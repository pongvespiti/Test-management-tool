import { SESSION_NOTE_KINDS, type SessionNoteDTO, type SessionNoteKind } from '@tmt/shared';

/** The kind filter above the notes: every kind, or one. */
export type NoteKindFilter = 'all' | SessionNoteKind;

/** Notes per kind, plus the total under `all` (shown next to each filter button). */
export function countNotesByKind(notes: readonly SessionNoteDTO[]): Record<NoteKindFilter, number> {
  const counts = { all: notes.length } as Record<NoteKindFilter, number>;
  for (const kind of SESSION_NOTE_KINDS) counts[kind] = 0;
  for (const n of notes) counts[n.kind] += 1;
  return counts;
}

/** Notes of one kind (or all) whose text or author contains the search text (case-insensitive). */
export function filterNotes(
  notes: readonly SessionNoteDTO[],
  kind: NoteKindFilter,
  search: string,
): SessionNoteDTO[] {
  const needle = search.trim().toLowerCase();
  return notes.filter(
    (n) =>
      (kind === 'all' || n.kind === kind) &&
      (needle === '' ||
        n.body.toLowerCase().includes(needle) ||
        (n.author?.displayName.toLowerCase().includes(needle) ?? false)),
  );
}
