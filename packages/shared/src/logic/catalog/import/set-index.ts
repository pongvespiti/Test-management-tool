import type { CatalogIds, CatalogSetDTO } from '../../../dto';
import { catalogIdsKey } from '../ids';
import type { CatalogImportState, CatalogImportStoredSet } from './types';

/** As the preview shows a set: without the mark, which is for the comparison only. */
function toSet(stored: CatalogImportStoredSet): CatalogSetDTO {
  const { correctedAway: _, ...set } = stored;
  return set;
}

/** The sets of the catalog: by their IDs, by id, and which classes have or had each. */
export class CatalogSetIndex {
  private readonly byIds: Map<string, CatalogSetDTO>;
  private readonly byId: Map<number, CatalogSetDTO>;
  private readonly users = new Map<number, Set<string>>();

  constructor({ sets, models }: Pick<CatalogImportState, 'sets' | 'models'>) {
    const inOwnState = sets.filter((s) => !s.correctedAway);
    this.byIds = new Map(inOwnState.map((s) => [catalogIdsKey(s), toSet(s)]));
    this.byId = new Map(sets.map((s) => [s.id, toSet(s)]));
    for (const c of models.flatMap((m) => m.classes)) {
      for (const p of c.periods) {
        const codes = this.users.get(p.configurationId);
        if (codes) codes.add(c.code);
        else this.users.set(p.configurationId, new Set([c.code]));
      }
    }
  }

  /** Not a record that was corrected away: for a recording or a correction it is not there. */
  find(ids: CatalogIds): CatalogSetDTO | undefined {
    return this.byIds.get(catalogIdsKey(ids));
  }

  get(id: number): CatalogSetDTO {
    return this.byId.get(id)!;
  }

  otherUsers(id: number, classCode: string): string[] {
    return [...(this.users.get(id) ?? [])].filter((code) => code !== classCode).toSorted();
  }
}
