import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import {
  ATTACHMENT_ENTITY_TYPES,
  CASE_PRIORITIES,
  CASE_STATUSES,
  CASE_TEMPLATES,
  CASE_TYPES,
  CATALOG_ACTIONS,
  CATALOG_APP_STATUSES,
  CATALOG_CHANGE_DECISIONS,
  CATALOG_CHANGE_SOURCES,
  CATALOG_CONTROL_PATHS,
  CATALOG_ENTITY_TYPES,
  CATALOG_FITMENTS,
  CATALOG_MARKET_STATUSES,
  CATALOG_PERIOD_SOURCES,
  CATALOG_PROPOSAL_KINDS,
  CATALOG_PROPOSAL_ORIGINS,
  CATALOG_PROPOSAL_STATUSES,
  CATALOG_SET_LABEL_VALUES,
  CATALOG_SPEC_SOURCES,
  CATALOG_SPEC_VALUES,
  COMMENT_ENTITY_TYPES,
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  DEFECT_STATUSES,
  IMPORT_KINDS,
  JUDGEMENTS,
  NOTIFICATION_KINDS,
  PLAN_STATUSES,
  PROJECT_ROLES,
  RELEASE_STATUSES,
  RESULT_SOURCES,
  RESULT_STATUSES,
  RUN_CONFIGURATION_SOURCES,
  serverFeatureKey,
} from '@tmt/shared';
import * as Enums from '../src/generated/prisma/enums.js';
import { ALL_TABLES } from '../src/tables.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const schema = fs.readFileSync(path.join(ROOT, 'prisma', 'schema.prisma'), 'utf8');
const migrationsDir = path.join(ROOT, 'prisma', 'migrations');
const migrationSql = fs
  .readdirSync(migrationsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => fs.readFileSync(path.join(migrationsDir, d.name, 'migration.sql'), 'utf8'))
  .join('\n');

/** `@@map("table")` of every model in the Prisma schema. */
const mappedTables = [
  ...schema.matchAll(/^model\s+\w+\s*\{[\s\S]*?@@map\("([^"]+)"\)[\s\S]*?^\}/gm),
].map((m) => m[1]);

describe('database schema contract', () => {
  it('maps every model to a snake_case table', () => {
    const models = [...schema.matchAll(/^model\s+(\w+)/gm)].map((m) => m[1]);
    expect(mappedTables).toHaveLength(models.length);
    for (const table of mappedTables) expect(table).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  it('lists every table exactly once in ALL_TABLES (used to reset the test database)', () => {
    expect(new Set(ALL_TABLES).size).toBe(ALL_TABLES.length);
    expect([...ALL_TABLES].sort()).toEqual([...mappedTables].sort());
  });

  it('creates every table in the committed migrations', () => {
    for (const table of mappedTables) {
      expect(migrationSql).toContain(`CREATE TABLE "${table}"`);
    }
  });

  it('gives the four server features the keys and the order of the shared rules', () => {
    const insert = /INSERT INTO "catalog_server_features" .*VALUES([\s\S]*?);/.exec(
      migrationSql,
    )![1]!;
    const rows = [...insert.matchAll(/\('([^']+)', (NULL|'[^']+'), '([^']+)', (\d+), CURRENT_/g)];
    expect(rows.map(([, name, nameTh, , order]) => [name, nameTh === 'NULL', order])).toEqual([
      ['Energy monitoring', false, '1'],
      ['Air card', false, '2'],
      ['GPS Interlock', true, '3'],
      ['Service linkage', false, '4'],
    ]);
    for (const [, name, , key] of rows) expect(key).toBe(serverFeatureKey(name!));
  });

  it.each([
    ['ProjectRole', PROJECT_ROLES],
    ['ReleaseStatus', RELEASE_STATUSES],
    ['CaseType', CASE_TYPES],
    ['CaseStatus', CASE_STATUSES],
    ['CasePriority', CASE_PRIORITIES],
    ['CaseTemplate', CASE_TEMPLATES],
    ['PlanStatus', PLAN_STATUSES],
    ['Judgement', JUDGEMENTS],
    ['ResultStatus', RESULT_STATUSES],
    ['ResultSource', RESULT_SOURCES],
    ['DefectStatus', DEFECT_STATUSES],
    ['DefectSeverity', DEFECT_SEVERITIES],
    ['DefectPriority', DEFECT_PRIORITIES],
    ['AttachmentEntityType', ATTACHMENT_ENTITY_TYPES],
    ['CommentEntityType', COMMENT_ENTITY_TYPES],
    ['ImportKind', IMPORT_KINDS],
    ['CatalogMarketStatus', CATALOG_MARKET_STATUSES],
    ['CatalogFitment', CATALOG_FITMENTS],
    ['CatalogEntityType', CATALOG_ENTITY_TYPES],
    ['CatalogAppStatus', CATALOG_APP_STATUSES],
    ['CatalogAction', CATALOG_ACTIONS],
    ['CatalogChangeSource', CATALOG_CHANGE_SOURCES],
    ['CatalogChangeDecision', CATALOG_CHANGE_DECISIONS],
    ['CatalogSetLabel', CATALOG_SET_LABEL_VALUES],
    ['CatalogPeriodSource', CATALOG_PERIOD_SOURCES],
    ['CatalogControlPath', CATALOG_CONTROL_PATHS],
    ['CatalogSpecValue', CATALOG_SPEC_VALUES],
    ['CatalogSpecSource', CATALOG_SPEC_SOURCES],
    ['CatalogProposalKind', CATALOG_PROPOSAL_KINDS],
    ['CatalogProposalOrigin', CATALOG_PROPOSAL_ORIGINS],
    ['CatalogProposalStatus', CATALOG_PROPOSAL_STATUSES],
    ['RunConfigurationSource', RUN_CONFIGURATION_SOURCES],
    ['NotificationKind', NOTIFICATION_KINDS],
  ])('database enum %s mirrors the shared contract', (name, values) => {
    const dbEnum = (Enums as Record<string, Record<string, string>>)[name];
    expect(dbEnum).toBeDefined();
    expect(Object.values(dbEnum!).sort()).toEqual([...values].sort());
  });
});
