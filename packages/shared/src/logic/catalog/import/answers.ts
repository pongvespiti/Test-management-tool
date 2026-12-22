/** The answers of the person, taken one by one; what is left at the end was not asked. */
import type {
  CatalogImportChangeDTO,
  CatalogImportProblemDTO,
  CatalogImportWarningDTO,
} from '../../../dto-catalog-import';

/** What each part of the comparison finds. */
export interface CatalogImportFindings {
  changes: CatalogImportChangeDTO[];
  warnings: CatalogImportWarningDTO[];
  problems: CatalogImportProblemDTO[];
}

export const noFindings = (): CatalogImportFindings => ({
  changes: [],
  warnings: [],
  problems: [],
});

export class CatalogImportAnswers<T> {
  private readonly open: Map<string, T>;

  constructor(
    private readonly list: CatalogImportProblemDTO['list'],
    answers: readonly T[],
    private readonly keyOf: (answer: T) => string,
    /** How a problem names the answer, when that is not its key. */
    private readonly nameOf: (answer: T) => string = keyOf,
  ) {
    this.open = new Map(answers.map((a) => [keyOf(a), a]));
  }

  /** The answer to a question; undefined = still open. */
  take(key: string): T | undefined {
    const answer = this.open.get(key);
    this.open.delete(key);
    return answer;
  }

  /** Call at the end: every answer that no question took. */
  notAsked(): CatalogImportProblemDTO[] {
    return [...this.open.values()].map((a) => ({
      list: this.list,
      key: this.nameOf(a),
      problem: 'not_asked',
    }));
  }
}
