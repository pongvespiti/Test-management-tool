import { describe, expect, it } from '@jest/globals';
import {
  DEFAULT_CATALOG_MODEL_FILTER,
  PROJECT_ROLES,
  catalogClassCode,
  catalogCodeKey,
  catalogGenChoices,
  catalogMarketChoices,
  catalogModelTotals,
  catalogQuickViewCounts,
  catalogRefNo,
  catalogRights,
  classesWithOtherStatus,
  effectiveMarketStatus,
  filterCatalogModels,
  hasDuplicateMarkets,
  isCatalogModelCode,
  isMarketCode,
  normalizeCatalogCode,
  normalizeMarkets,
  type CatalogFilterRow,
  type CatalogMarketStatus,
  type CatalogModelFilter,
} from '../src';

describe('catalog codes', () => {
  it.each(['ACU**X', ' acu1**x ', 'AC-U/**', '**A'])('accepts %j', (code) => {
    expect(isCatalogModelCode(code)).toBe(true);
  });

  it.each(['', 'ACU25X', 'ACU*X', 'ACU***X', 'A**B**', '**', '-**', 'ACU **X', 'ACU**_', 'ßAC**'])(
    'refuses %j',
    (code) => {
      expect(isCatalogModelCode(code)).toBe(false);
    },
  );

  it('stores codes trimmed and in upper case', () => {
    expect(normalizeCatalogCode(' ack**d ')).toBe('ACK**D');
  });

  it('treats letter case, spaces, - and / as the same code', () => {
    for (const same of ['ACU**X', 'acu**x', 'AC-U**/X', ' AC U**X ']) {
      expect(catalogCodeKey(same)).toBe('ACU**X');
    }
  });

  it('puts the size in the place of the stars', () => {
    expect(catalogClassCode('ACU**X', 25)).toBe('ACU25X');
    // Two models can give the same class code; the unique key has to refuse the second.
    expect(catalogClassCode('ACU1**X', 25)).toBe(catalogClassCode('ACU**X', 125));
  });

  it('writes the reference number with at least two digits', () => {
    expect([1, 99, 100].map(catalogRefNo)).toEqual(['FAM-01', 'FAM-99', 'FAM-100']);
  });
});

describe('catalog markets', () => {
  it('takes 2 to 10 letters or digits', () => {
    expect(['TH', ' vn ', 'EU27', 'ABCDEFGHIJ'].every(isMarketCode)).toBe(true);
    expect(['', 'T', 'ABCDEFGHIJK', 'T-H', 'T H'].some(isMarketCode)).toBe(false);
  });

  it('finds duplicates in any letter case and stores a sorted list', () => {
    expect(hasDuplicateMarkets(['TH', 'th '])).toBe(true);
    expect(hasDuplicateMarkets(['TH', 'VN'])).toBe(false);
    expect(normalizeMarkets(['tw', ' TH'])).toEqual(['TH', 'TW']);
  });

  it('offers the values already used', () => {
    expect(catalogMarketChoices([{ markets: ['TW', 'TH'] }, { markets: ['TH'] }])).toEqual([
      'TH',
      'TW',
    ]);
    expect(catalogGenChoices([{ gen: 'Gen 10' }, { gen: 'Gen 3' }, { gen: 'Gen 3' }])).toEqual([
      'Gen 3',
      'Gen 10',
    ]);
    expect(catalogMarketChoices([])).toEqual([]);
  });
});

describe('catalogRights', () => {
  const nobody = { isAdmin: false, isTechnician: false, isServerTeam: false, roles: [] };

  it.each(PROJECT_ROLES.map((role) => [role, role === 'lead' || role === 'manager'] as const))(
    'a %s of one project reads; edits: %s',
    (role, edit) => {
      expect(catalogRights({ ...nobody, roles: [role] })).toEqual({
        read: true,
        edit,
        editServerFeatures: edit,
        propose: edit || role === 'tester',
      });
    },
  );

  it('one lead or manager role among others is enough', () => {
    expect(catalogRights({ ...nobody, roles: ['viewer', 'manager'] }).edit).toBe(true);
  });

  it('admins edit and accounts without a project read', () => {
    expect(catalogRights({ ...nobody, isAdmin: true })).toEqual({
      read: true,
      edit: true,
      editServerFeatures: true,
      propose: true,
    });
    expect(catalogRights(nobody)).toEqual({
      read: true,
      edit: false,
      editServerFeatures: false,
      propose: false,
    });
  });

  it('the server team edits the server features only, also beside a role that edits nothing', () => {
    const rights = { read: true, edit: false, editServerFeatures: true, propose: false };
    expect(catalogRights({ ...nobody, isServerTeam: true })).toEqual(rights);
    expect(catalogRights({ ...nobody, isServerTeam: true, roles: ['viewer'] })).toEqual(rights);
    expect(catalogRights({ ...nobody, isServerTeam: true, roles: ['tester'] })).toEqual({
      ...rights,
      propose: true,
    });
    expect(catalogRights({ ...nobody, isServerTeam: true, roles: ['lead'] }).edit).toBe(true);
  });

  it('technicians get none, whatever else they are', () => {
    expect(
      catalogRights({ isAdmin: true, isTechnician: true, isServerTeam: true, roles: ['lead'] }),
    ).toEqual({
      read: false,
      edit: false,
      editServerFeatures: false,
      propose: false,
    });
  });
});

describe('market status of a class', () => {
  const cls = (marketStatus: CatalogMarketStatus | null, retiredAt: string | null = null) => ({
    marketStatus,
    retiredAt,
  });

  it('is its own, otherwise that of the model', () => {
    expect(effectiveMarketStatus({ marketStatus: 'current' }, cls(null))).toBe('current');
    expect(effectiveMarketStatus({ marketStatus: 'current' }, cls('new'))).toBe('new');
  });

  it('is named below the model only when it differs and the class is in use', () => {
    const differs = cls('new');
    const classes = [cls(null), cls('current'), differs, cls('new', '2026-12-01T00:00:00.000Z')];
    expect(classesWithOtherStatus({ marketStatus: 'current', classes })).toEqual([differs]);
  });
});

describe('catalog list filter', () => {
  const row = (code: string, values: Partial<CatalogFilterRow> = {}): CatalogFilterRow => ({
    code,
    remark: null,
    markets: ['TH'],
    gen: 'Gen 3',
    marketStatus: 'current',
    retiredAt: null,
    classes: [],
    appSupport: null,
    waiting: 0,
    ...values,
  });
  const cls = (swIndoor: string, eepromOutdoor = 'EE-3310') => ({
    code: 'ACZ25Z',
    retiredAt: null,
    currentSet: { swIndoor, swOutdoor: 'SW-5120', eepromIndoor: 'EE-2214', eepromOutdoor },
  });
  const models = [
    row('ACK**A', { classes: [cls('SW-4120')] }),
    row('ACU-1**X', {
      markets: ['VN'],
      gen: 'Gen 4',
      marketStatus: 'new',
      classes: [cls('SW-4120'), cls('SW-4121', '')],
    }),
    row('ACL**C', {
      markets: ['TW', 'VN'],
      remark: 'Hotel projects',
      marketStatus: 'discontinued',
    }),
    row('ACR**J', { retiredAt: '2026-12-01T00:00:00.000Z' }),
  ];
  const codes = (filter: Partial<CatalogModelFilter>) =>
    filterCatalogModels(models, { ...DEFAULT_CATALOG_MODEL_FILTER, ...filter }).map((m) => m.code);

  it('shows the models in use by default and the retired ones on request', () => {
    expect(codes({})).toEqual(['ACK**A', 'ACU-1**X', 'ACL**C']);
    expect(codes({ retired: true })).toEqual(['ACR**J']);
  });

  it('several markets list the models of either one', () => {
    expect(codes({ markets: ['TH', 'VN'] })).toEqual(['ACK**A', 'ACU-1**X', 'ACL**C']);
    expect(codes({ markets: ['TW'] })).toEqual(['ACL**C']);
  });

  it('searches code and remark', () => {
    expect(codes({ q: ' ack ' })).toEqual(['ACK**A']);
    expect(codes({ q: 'acu1' })).toEqual(['ACU-1**X']);
    expect(codes({ q: 'acz25' })).toEqual(['ACK**A', 'ACU-1**X']);
    expect(codes({ q: 'hotel' })).toEqual(['ACL**C']);
    expect(codes({ q: '-' })).toEqual(['ACU-1**X']);
    expect(codes({ q: 'zzz' })).toEqual([]);
  });

  it('several market statuses list the models of either one', () => {
    expect(codes({ marketStatuses: ['new', 'discontinued'] })).toEqual(['ACU-1**X', 'ACL**C']);
    expect(codes({ gen: 'Gen 4', marketStatuses: ['current'] })).toEqual([]);
  });

  it('finds the models with an ID, apart from the plain search', () => {
    expect(codes({ ids: ' sw-4120 ' })).toEqual(['ACK**A', 'ACU-1**X']);
    expect(codes({ ids: '4121' })).toEqual(['ACU-1**X']);
    expect(codes({ ids: ' ' })).toHaveLength(3);
    expect(codes({ q: 'SW-4120' })).toEqual([]);
  });

  it('shows the models that miss an ID', () => {
    expect(codes({ view: 'ids_missing' })).toEqual(['ACU-1**X']);
  });

  it('shows every model with a request that waits, a retired one too', () => {
    const asked = models.map((m, i) => ({ ...m, waiting: [0, 2, 0, 1][i]! }));
    const inView = (filter: Partial<CatalogModelFilter>) => {
      const full = { ...DEFAULT_CATALOG_MODEL_FILTER, ...filter };
      const shown = filterCatalogModels(asked, full).map((m) => m.code);
      expect(catalogQuickViewCounts(asked, full).waiting).toBe(
        filterCatalogModels(asked, { ...full, view: 'waiting' }).length,
      );
      return shown;
    };
    expect(inView({ view: 'waiting' })).toEqual(['ACU-1**X', 'ACR**J']);
    expect(inView({ view: 'waiting', retired: true })).toEqual(['ACR**J']);
    expect(inView({ view: 'waiting', markets: ['VN'] })).toEqual(['ACU-1**X']);
    expect(inView({ view: 'all' })).toHaveLength(3);
    // The number of the menu, whatever models it is about.
    expect(catalogModelTotals(asked).waiting).toBe(3);
  });

  it('counts each view with the other filters, not with the open view', () => {
    const count = (filter: Partial<CatalogModelFilter>) =>
      catalogQuickViewCounts(models, { ...DEFAULT_CATALOG_MODEL_FILTER, ...filter });
    expect(count({ view: 'ids_missing' })).toEqual({ all: 3, waiting: 0, ids_missing: 1 });
    expect(count({ marketStatuses: ['current'] })).toEqual({ all: 1, waiting: 0, ids_missing: 0 });
  });
});
