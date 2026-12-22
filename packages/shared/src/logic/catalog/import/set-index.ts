import type { CatalogIds, CatalogSetDTO } from '../../../dto';
import { catalogIdsKey } from '../ids';
import type { CatalogImportState } from './types';

/** The sets of the catalog: by their IDs, by id, and which classes have or had each. */
export class CatalogSetIndex {
  private readonly byIds: Map<string, CatalogSetDTO>;
  private readonly byId: Map<number, CatalogSetDTO>;
  private readonly users = new Map<number, Set<string>>();

  constructor({ sets, models }: Pick<CatalogImportState, 'sets' | 'models'>) {
    this.byIds = new Map(sets.map((s) => [catalogIdsKey(s), s]));
    this.byId = new Map(sets.map((s) => [s.id, s]));
    for (const c of models.flatMap((m) => m.classes)) {
      for (const p of c.periods) {
        const codes = this.users.get(p.configurationId);
        if (codes) codes.add(c.code);
        else this.users.set(p.configurationId, new Set([c.code]));
      }
    }
  }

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
