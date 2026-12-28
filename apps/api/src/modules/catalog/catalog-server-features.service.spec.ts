import { beforeEach, describe, expect, it } from '@jest/globals';
import { catalogHistoryMock, serverFeatureRow } from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import { CatalogServerFeaturesService } from './catalog-server-features.service.js';
import type { ServerFeatureRow } from './catalog-server.queries.js';

describe('CatalogServerFeaturesService', () => {
  const me = authUser();
  const GONE = new Date('2026-12-01');
  const updatedAt = serverFeatureRow(1).updatedAt.toISOString();
  let mock: PrismaMock;
  let service: CatalogServerFeaturesService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  const stored = (...rows: ServerFeatureRow[]) => {
    mock.db.catalogServerFeature.findMany.mockResolvedValue(rows);
    mock.db.catalogServerFeature.findUnique.mockResolvedValue(rows[0] ?? null);
  };

  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogServerFeaturesService(mock.prisma, changes.history);
  });

  it('counts the models in use, and tells a feature that only retired models have', async () => {
    const of = (id: number, retiredAt: Date | null = null) => ({
      class: { model: { id, retiredAt } },
    });
    stored(
      serverFeatureRow(1, { values: [of(1), of(1), of(2), of(3, GONE)] }),
      serverFeatureRow(2, { values: [of(3, GONE)] }),
      serverFeatureRow(3, { retiredAt: GONE }),
    );
    await expect(service.list()).resolves.toMatchObject([
      { id: 1, modelCount: 2, deletable: false },
      { id: 2, modelCount: 0, deletable: false },
      { id: 3, modelCount: 0, deletable: true, retiredAt: GONE.toISOString() },
    ]);
  });

  it('adds a feature after all others, retired ones too', async () => {
    stored(serverFeatureRow(4), serverFeatureRow(9, { retiredAt: GONE }));
    mock.db.catalogServerFeature.create.mockResolvedValue({ id: 10 } as never);
    await service.create(me, { name: 'Air card', nameTh: null });
    expect(mock.db.catalogServerFeature.create.mock.calls[0]![0].data).toEqual({
      name: 'Air card',
      nameTh: null,
      nameKey: 'air card',
      sortOrder: 10,
      createdById: 1,
      updatedById: 1,
    });
    expect(changes.recorded().rows).toMatchObject([
      { entityType: 'server_feature', entityId: 10, action: 'created', modelId: null },
    ]);
  });

  it('refuses a name in another letter case, and says that the other one is retired', async () => {
    stored(serverFeatureRow(1), serverFeatureRow(2, { retiredAt: GONE }));
    await expect(service.create(me, { name: 'f2', nameTh: null })).rejects.toMatchObject({
      status: 409,
      code: 'CATALOG_SERVER_FEATURE_TAKEN',
      message: 'Server feature F2 exists already and is retired: restore it instead',
      details: { id: 2, name: 'F2', retired: true },
    });
    await expect(service.update(me, 1, { name: 'f2', updatedAt })).rejects.toMatchObject({
      code: 'CATALOG_SERVER_FEATURE_TAKEN',
    });
  });

  it('writes its own name in another letter case', async () => {
    stored(serverFeatureRow(1));
    await service.update(me, 1, { name: 'f1', updatedAt });
    expect(changes.recorded()).toMatchObject({
      summary: 'Changed server feature f1',
      rows: [{ action: 'updated', before: { featureName: 'F1' }, after: { featureName: 'f1' } }],
    });
  });

  it('writes nothing for the names it has', async () => {
    stored(serverFeatureRow(1));
    await service.update(me, 1, { name: 'F1', nameTh: null, updatedAt });
    expect(mock.db.catalogServerFeature.update).not.toHaveBeenCalled();
    expect(changes.recordChange).not.toHaveBeenCalled();
  });

  it('refuses a stale change first, then a retired feature', async () => {
    stored(serverFeatureRow(1, { retiredAt: GONE }));
    const change = { nameTh: 'ก' };
    await expect(
      service.update(me, 1, { ...change, updatedAt: GONE.toISOString() }),
    ).rejects.toMatchObject({ code: 'CATALOG_CHANGED' });
    await expect(service.update(me, 1, { ...change, updatedAt })).rejects.toMatchObject({
      status: 422,
      code: 'CATALOG_SERVER_FEATURE_RETIRED',
    });
  });

  it('keeps the reason of a retire, and retiring twice writes nothing', async () => {
    stored(serverFeatureRow(1));
    await service.setRetired(me, 1, true, 'Replaced');
    expect(changes.recorded().rows).toEqual([
      expect.objectContaining({
        action: 'retired',
        before: { featureName: 'F1', retired: false },
        after: { featureName: 'F1', retired: true },
        reason: 'Replaced',
      }),
    ]);
    stored(serverFeatureRow(1, { retiredAt: GONE }));
    await service.setRetired(me, 1, true);
    expect(changes.recordChange).toHaveBeenCalledTimes(1);
  });
});
