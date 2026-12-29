/**
 * The unsent results of each person in localStorage, one key per run case so that two tabs never
 * write over each other's entries. An entry the browser refuses to store stays in memory and is
 * reported.
 */
import { storageGet, storageSet } from '@/lib/storage';
import type { UnsentResult } from './unsent-model';

const PREFIX = 'tmt:unsent:';
const DONE_PREFIX = 'tmt:unsent-done:';
/** Saves remembered so that a draft typed while they were on their way does not meet them. */
const DONE_KEPT = 100;

const keyOf = (userId: number, runCaseId: number) => `${PREFIX}${userId}:${runCaseId}`;

function parse(raw: string | null): UnsentResult | null {
  if (!raw) return null;
  try {
    const e = JSON.parse(raw) as UnsentResult;
    return typeof e?.runCaseId === 'number' && Array.isArray(e.saves) && e.draft ? e : null;
  } catch {
    return null;
  }
}

function storedKeys(prefix: string): string[] {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    return keys;
  } catch {
    return [];
  }
}

export class UnsentStorage {
  /** Entries that could not be stored: they last only as long as this page. */
  private readonly memory = new Map<number, UnsentResult>();

  constructor(private readonly userId: number) {}

  get(runCaseId: number): UnsentResult | null {
    return this.memory.get(runCaseId) ?? parse(storageGet(keyOf(this.userId, runCaseId)));
  }

  /** False = the browser did not keep it. */
  put(entry: UnsentResult): boolean {
    const key = keyOf(this.userId, entry.runCaseId);
    const raw = JSON.stringify(entry);
    storageSet(key, raw);
    const kept = storageGet(key) === raw;
    if (kept) this.memory.delete(entry.runCaseId);
    else this.memory.set(entry.runCaseId, entry);
    return kept;
  }

  remove(runCaseId: number): void {
    this.memory.delete(runCaseId);
    storageSet(keyOf(this.userId, runCaseId), null);
  }

  all(): UnsentResult[] {
    const stored = storedKeys(`${PREFIX}${this.userId}:`)
      .map((k) => parse(storageGet(k)))
      .filter((e) => e !== null && !this.memory.has(e.runCaseId)) as UnsentResult[];
    return [...stored, ...this.memory.values()].toSorted((a, b) => a.at - b.at);
  }

  get unstored(): number {
    return this.memory.size;
  }

  /** Remembers that the save which had seen `from` became result `to`. */
  done(runCaseId: number, from: number | null, to: number): void {
    const list = [...this.doneList(), [runCaseId, from, to] as const].slice(-DONE_KEPT);
    storageSet(`${DONE_PREFIX}${this.userId}`, JSON.stringify(list));
  }

  /** A save was undone: nothing leads to its result any more. */
  forget(runCaseId: number, to: number): void {
    const list = this.doneList().filter(([id, , became]) => id !== runCaseId || became !== to);
    storageSet(`${DONE_PREFIX}${this.userId}`, JSON.stringify(list));
  }

  /** What a person who saw `seen` has really seen, counting their own saves since. */
  seenAfterOwnSaves(runCaseId: number, seen: number | null): number | null {
    let current = seen;
    for (const [id, from, to] of this.doneList()) {
      if (id === runCaseId && from === current) current = to;
    }
    return current;
  }

  private doneList(): (readonly [number, number | null, number])[] {
    try {
      const list = JSON.parse(storageGet(`${DONE_PREFIX}${this.userId}`) ?? '[]') as unknown;
      return Array.isArray(list) ? (list as [number, number | null, number][]) : [];
    } catch {
      return [];
    }
  }
}

/** Entries on this computer that wait for a sign-in, whoever typed them (only the number). */
export function countWaitingForSignIn(): number {
  return storedKeys(PREFIX)
    .map((k) => parse(storageGet(k)))
    .filter((e) => e?.state === 'auth').length;
}
