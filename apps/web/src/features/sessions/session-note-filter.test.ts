import { describe, expect, it } from '@jest/globals';
import type { SessionNoteDTO } from '@tmt/shared';
import { countNotesByKind, filterNotes } from './session-note-filter';

const note = (id: number, kind: SessionNoteDTO['kind'], body: string): SessionNoteDTO => ({
  id,
  kind,
  body,
  author: { id: 1, username: 'alice', displayName: 'Alice Tester' },
  createdAt: '2026-11-10T09:00:00.000Z',
});
const notes = [
  note(1, 'note', 'Router restarted twice'),
  note(2, 'bug', 'Pairing lost after restart'),
  note(3, 'question', 'Is the timeout 30 s?'),
];

describe('session note filter', () => {
  it('counts notes per kind and in total', () => {
    expect(countNotesByKind(notes)).toEqual({ all: 3, note: 1, bug: 1, question: 1, idea: 0 });
  });

  it('filters by kind, by text (any case) and by both', () => {
    expect(filterNotes(notes, 'all', '')).toHaveLength(3);
    expect(filterNotes(notes, 'bug', '').map((n) => n.id)).toEqual([2]);
    expect(filterNotes(notes, 'all', 'RESTART').map((n) => n.id)).toEqual([1, 2]);
    expect(filterNotes(notes, 'note', 'pairing')).toEqual([]);
    expect(filterNotes(notes, 'all', 'alice')).toHaveLength(3);
  });
});
