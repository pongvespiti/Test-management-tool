/**
 * The queue that sends results. A result is stored before it is sent and removed only when the
 * server has answered; while it is stored it is shown as waiting. It runs for one person.
 */
import type { RunCaseDTO, SavedRunCaseDTO, UndoResultsDTO } from '@tmt/shared';
import { ApiError } from '@/services/client';
import type { SetResultBody } from '@/services/runs';
import type { ResultDraft } from '../drafts';
import { wholeResultBody } from '../result-body';
import {
  failureKind,
  mergedBody,
  newSaveKey,
  sameAnswer,
  theirsOf,
  type PendingSave,
  type UnsentResult,
} from './unsent-model';
import { UnsentStorage } from './unsent-storage';

export interface OutboxEvents {
  send: (entry: UnsentResult, body: SetResultBody) => Promise<SavedRunCaseDTO>;
  /** A save was answered with success; called before the entry goes. */
  onSaved: (entry: UnsentResult, saved: SavedRunCaseDTO) => void;
  /** Somebody else had recorded the same result without text: nothing to ask. */
  onSameAnswer: (entry: UnsentResult) => void;
  /** The server answered that the run case is not what this computer thinks. */
  onStale: (entry: UnsentResult) => void;
  /** Takes a saved result back. */
  undo: (entry: UnsentResult, resultId: number) => Promise<UndoResultsDTO>;
  /** An undo that waited for the server is done. Ends when the restored row has been read. */
  onUndone: (entry: UnsentResult) => Promise<void> | void;
  /** The result stays: something was recorded on top, or the server refuses the undo. */
  onUndoRefused: (entry: UnsentResult, err: unknown) => void;
  /** Who the session belongs to now. */
  sessionUserId: () => Promise<number>;
}

export interface LastSaved {
  runId: number;
  displayId: string;
  at: number;
}

export interface OutboxSnapshot {
  entries: readonly UnsentResult[];
  sending: ReadonlySet<number>;
  lastSaved: LastSaved | null;
  /** Entries the browser could not store. */
  unstored: number;
  /** The save that can be undone: the last Save and next. */
  offer: UndoOffer | null;
}

/** What is needed to take one save back, also after the server has answered it. */
export interface UndoOffer {
  key: string;
  projectId: number;
  runId: number;
  runCaseId: number;
  displayId: string;
  save: PendingSave;
  /** `Date.now()` of the save: the offer lasts a few seconds from then. */
  at: number;
  /** The case's row as it was before the save. */
  previous?: RunCaseDTO;
}

/** `removed`: it was never sent. `pending`: it is on its way. `sent`: the server had answered it. */
export type UndoStep = 'removed' | 'pending' | 'sent' | 'gone';

export type NewSave = Pick<
  UnsentResult,
  'projectId' | 'runId' | 'runCaseId' | 'displayId' | 'stay'
> & {
  body: SetResultBody;
  draft: ResultDraft;
  seen: number | null;
  /** The row before this save, kept for Undo. */
  previous?: RunCaseDTO;
};

export class Outbox {
  private readonly storage: UnsentStorage;
  private readonly sending = new Set<number>();
  private readonly listeners = new Set<() => void>();
  private lastSaved: LastSaved | null = null;
  private offer: UndoOffer | null = null;
  /** Result ids of the answered saves of this page, by save key. */
  private readonly answered = new Map<string, number>();
  private snapshot: OutboxSnapshot;
  private stopped = false;

  constructor(
    readonly userId: number,
    private readonly events: OutboxEvents,
  ) {
    this.storage = new UnsentStorage(userId);
    this.snapshot = this.read();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): OutboxSnapshot => this.snapshot;

  /** Reads again what is stored (also after another tab wrote). */
  refresh = (): void => {
    this.snapshot = this.read();
    this.listeners.forEach((l) => l());
  };

  start(): void {
    this.stopped = false;
    this.refresh();
    // A new page means a fresh sign-in may have happened: the held-back ones are tried too.
    this.flush(true);
  }

  stop(): void {
    this.stopped = true;
  }

  get(runCaseId: number): UnsentResult | null {
    return this.storage.get(runCaseId);
  }

  seenAfterOwnSaves(runCaseId: number, seen: number | null): number | null {
    return this.storage.seenAfterOwnSaves(runCaseId, seen);
  }

  /**
   * Keeps a result and sends it. Saves of one case go one after the other; a new one for a case
   * that waits for a choice replaces what was there. False = the browser could not store it.
   */
  enqueue({ body, draft, seen, previous, ...of }: NewSave): boolean {
    const old = this.storage.get(of.runCaseId);
    const queued = old && (old.state === 'waiting' || old.state === 'auth') ? old.saves : [];
    // Typed work that could not go (not yet chosen, or closed) is not replaced by the new save.
    const stuck = old?.state === 'conflict' || old?.state === 'closed';
    const save = {
      key: newSaveKey(),
      body,
      seen: this.seenAfterOwnSaves(of.runCaseId, seen),
      draft,
    };
    const kept = this.storage.put({
      ...of,
      userId: this.userId,
      state: 'waiting',
      saves: [...queued, save],
      draft,
      kept: stuck ? old.draft : old?.kept,
      keepKept: stuck || old?.keepKept,
      failed: queued.length > 0 && old?.failed,
      at: Date.now(),
    });
    // Only the last Save and next is offered for Undo; any later save ends the offer.
    this.offer = of.stay
      ? null
      : {
          key: save.key,
          projectId: of.projectId,
          runId: of.runId,
          runCaseId: of.runCaseId,
          displayId: of.displayId,
          save,
          at: Date.now(),
          previous,
        };
    this.refresh();
    this.flush();
    return kept;
  }

  /** Something else was done since: the last save is no longer offered. */
  clearOffer(): void {
    if (!this.offer) return;
    this.offer = null;
    this.refresh();
  }

  /**
   * Takes the offered save back. A save that was never sent leaves the queue; one that may be on
   * the server is kept, marked, and undone when the server has answered it (also after a reload).
   */
  undo(offer: UndoOffer): UndoStep {
    if (this.offer?.key !== offer.key) return 'gone';
    this.offer = null;
    const step = this.takeBack(offer);
    this.refresh();
    this.flush();
    return step;
  }

  private takeBack(offer: UndoOffer): UndoStep {
    const { runCaseId, save } = offer;
    const entry = this.storage.get(runCaseId);
    const found = entry?.saves.find((s) => s.key === save.key);
    if (entry && found) {
      const onItsWay = entry.saves[0] === found && this.sending.has(runCaseId);
      // In the way of another result, or refused: nothing was written.
      const notWritten = entry.state !== 'waiting' && entry.state !== 'auth';
      if (notWritten || !(found.tried || onItsWay)) {
        this.drop(entry, save.key);
        return 'removed';
      }
      const saves = entry.saves.map((s) => (s.key === save.key ? { ...s, undo: true } : s));
      this.storage.put({ ...entry, saves });
      return 'pending';
    }
    const resultId = this.answered.get(save.key);
    if (resultId === undefined) return 'gone';
    // The same key again is answered with the same result, then that result is undone.
    this.storage.forget(runCaseId, resultId);
    this.storage.put({
      userId: this.userId,
      projectId: offer.projectId,
      runId: offer.runId,
      runCaseId,
      displayId: offer.displayId,
      draft: save.draft,
      at: Date.now(),
      ...entry,
      state: 'waiting',
      saves: [{ ...save, tried: true, undo: true }, ...(entry?.saves ?? [])],
    });
    return 'sent';
  }

  /** Removes one save that wrote nothing; typed work kept from before stays. */
  private drop(entry: UnsentResult, key: string): void {
    const saves = entry.saves.filter((s) => s.key !== key);
    const last = saves.at(-1);
    if (last) this.storage.put({ ...entry, saves, draft: last.draft });
    else if (entry.kept) this.storage.put({ ...entry, state: 'held', saves, theirs: undefined });
    else this.storage.remove(entry.runCaseId);
  }

  /** Sends what waits (with `auth`: also what waited for a sign-in). */
  flush(auth = false): void {
    for (const entry of this.storage.all()) {
      if (entry.state === 'waiting' || (auth && entry.state === 'auth')) void this.run(entry);
    }
  }

  /** "Use my result": goes on top of the one in the way, which stays in the history. */
  saveMine(runCaseId: number): void {
    const entry = this.storage.get(runCaseId);
    const last = entry?.saves.at(-1);
    // `theirs` is null when the newest result was taken back with Undo meanwhile.
    if (!entry || !last || entry.theirs === undefined) return;
    this.storage.put({
      ...entry,
      state: 'waiting',
      theirs: undefined,
      saves: [
        {
          ...last,
          body: wholeResultBody(last.draft, last.body),
          key: newSaveKey(),
          seen: entry.theirs?.id ?? null,
          tried: false,
        },
      ],
    });
    this.refresh();
    this.flush();
  }

  /** "Keep the other result": nothing is written, what was typed stays here as a draft. */
  keepTheirs(runCaseId: number): void {
    const entry = this.storage.get(runCaseId);
    if (!entry) return;
    this.storage.put({
      ...entry,
      state: 'held',
      saves: [],
      theirs: undefined,
      kept: entry.draft,
    });
    this.refresh();
  }

  /** Deletes the kept draft (and the entry when nothing else is in it). */
  dropKept(runCaseId: number): void {
    const entry = this.storage.get(runCaseId);
    if (!entry) return;
    if (entry.state === 'held') this.storage.remove(runCaseId);
    else this.storage.put({ ...entry, kept: undefined });
    this.refresh();
  }

  /** The case form took a refused result back to correct it. */
  takeRefused(runCaseId: number): void {
    const entry = this.storage.get(runCaseId);
    if (entry?.state !== 'refused') return;
    if (entry.kept) this.storage.put({ ...entry, state: 'held', saves: [] });
    else this.storage.remove(runCaseId);
    this.refresh();
  }

  remove(runCaseId: number): void {
    this.storage.remove(runCaseId);
    this.refresh();
  }

  private read(): OutboxSnapshot {
    return {
      entries: this.storage.all(),
      sending: new Set(this.sending),
      lastSaved: this.lastSaved,
      unstored: this.storage.unstored,
      offer: this.offer,
    };
  }

  private async run(entry: UnsentResult): Promise<void> {
    const id = entry.runCaseId;
    const head = entry.saves[0];
    if (this.stopped || !head || this.sending.has(id)) return;
    this.sending.add(id);
    const current = this.storage.get(id);
    if (current?.saves[0]?.key === head.key && !head.tried) {
      this.storage.put({
        ...current,
        saves: [{ ...head, tried: true }, ...current.saves.slice(1)],
      });
    }
    this.refresh();
    try {
      const saved = await this.events.send(entry, {
        ...head.body,
        lastResultId: head.seen,
        clientKey: head.key,
        savedBy: this.userId,
      });
      // Asked again: Undo may have been pressed while it was on its way.
      const sent = this.storage.get(id)?.saves[0];
      if (sent?.key === head.key && sent.undo) await this.takeResultBack(id, head.key, saved);
      else this.accept(id, head.key, saved);
    } catch (err) {
      this.refuse(id, head.key, await this.reason(err));
    } finally {
      this.sending.delete(id);
      this.refresh();
      // The next save of the same case (typed while this one was on its way).
      const next = this.storage.get(id);
      if (next?.state === 'waiting' && next.saves[0] && next.saves[0].key !== head.key) {
        void this.run(next);
      }
    }
  }

  /**
   * A refusal that would end the retries counts only for the writer's own session: somebody else
   * signed in on this computer is refused by the role check before `savedBy` is looked at.
   */
  private async reason(err: unknown): Promise<unknown> {
    if (failureKind(err) !== 'closed') return err;
    try {
      if ((await this.events.sessionUserId()) === this.userId) return err;
    } catch (probe) {
      return probe;
    }
    return new ApiError(403, 'SIGNED_IN_AS_OTHER', 'Signed in as somebody else');
  }

  /** The second half of an undo that waited: the save is answered, now it is taken back. */
  private async takeResultBack(
    runCaseId: number,
    key: string,
    saved: SavedRunCaseDTO,
  ): Promise<void> {
    const entry = this.storage.get(runCaseId);
    if (!entry) return;
    let answer: UndoResultsDTO;
    try {
      answer = await this.events.undo(entry, saved.savedResultId);
    } catch (err) {
      const reason = await this.reason(err);
      const kind = failureKind(reason);
      // No answer: both steps are repeated, the save is answered from its key.
      if (kind === 'retry' || kind === 'auth') return this.refuse(runCaseId, key, reason);
      this.accept(runCaseId, key, saved);
      return this.events.onUndoRefused(entry, err);
    }
    const undone = answer.undone.find((u) => u.runCaseId === runCaseId);
    if (!undone) {
      const kept = this.storage.get(runCaseId);
      if (kept?.saves[0]?.key !== key) return;
      this.accept(runCaseId, key, saved);
      return this.events.onUndoRefused(kept, null);
    }
    // The entry stays until the restored row is read: until then typed text is still a draft.
    await this.events.onUndone(entry);
    const now = this.storage.get(runCaseId);
    if (now?.saves[0]?.key !== key) return;
    this.storage.forget(runCaseId, saved.savedResultId);
    this.lastSaved = null;
    const [, next, ...rest] = now.saves;
    if (next) {
      const saves = [{ ...next, seen: undone.lastResultId }, ...rest];
      this.storage.put({ ...now, state: 'waiting', failed: false, saves });
    } else this.drop(now, key);
  }

  private accept(runCaseId: number, key: string, saved: SavedRunCaseDTO): void {
    const entry = this.storage.get(runCaseId);
    const head = entry?.saves[0];
    // Another tab may have handled it already.
    if (!entry || head?.key !== key) return;
    this.storage.done(runCaseId, head.seen, saved.savedResultId);
    this.answered.set(key, saved.savedResultId);
    this.events.onSaved(entry, saved);
    this.lastSaved = { runId: entry.runId, displayId: entry.displayId, at: Date.now() };
    const [, next, ...rest] = entry.saves;
    if (!next) this.settle(entry);
    else {
      this.storage.put({
        ...entry,
        state: 'waiting',
        failed: false,
        saves: [{ ...next, seen: saved.savedResultId }, ...rest],
      });
    }
  }

  /** Nothing is left to send: the entry goes, unless typed work nobody has seen is in it. */
  private settle(entry: UnsentResult): void {
    if (!entry.keepKept || !entry.kept) this.storage.remove(entry.runCaseId);
    else this.storage.put({ ...entry, state: 'held', saves: [], theirs: undefined, failed: false });
  }

  private refuse(runCaseId: number, key: string, err: unknown): void {
    const entry = this.storage.get(runCaseId);
    if (!entry || entry.saves[0]?.key !== key) return;
    const kind = failureKind(err);
    if (kind === 'retry') {
      this.storage.put({ ...entry, state: 'waiting', failed: true });
      return;
    }
    if (kind === 'auth') {
      this.storage.put({ ...entry, state: 'auth', failed: true });
      return;
    }
    // An undone save that is refused wrote nothing: it just goes, the later ones still do.
    if (entry.saves[0].undo) {
      this.drop(entry, key);
      return;
    }
    // Later saves of the case cannot go either: they are folded into one.
    const last = {
      ...entry.saves.at(-1)!,
      body: mergedBody(entry.saves),
      seen: entry.saves[0].seen,
    };
    const folded = { ...entry, saves: [last], draft: last.draft, failed: false };
    const message = err instanceof Error ? err.message : undefined;
    // Refused or closed wrote nothing: its offer, which says the case was saved, goes.
    if (kind !== 'conflict' && entry.saves.some((s) => s.key === this.offer?.key))
      this.offer = null;
    if (kind !== 'conflict') {
      this.storage.put({ ...folded, state: kind, message });
      return;
    }
    const theirs = theirsOf(err);
    this.events.onStale(folded);
    const status = last.body.status;
    if (sameAnswer(theirs, last.draft, status)) {
      this.settle(folded);
      this.events.onSameAnswer({ ...folded, theirs });
      return;
    }
    this.storage.put({ ...folded, state: 'conflict', theirs });
  }
}
