import type {
  CatalogControlPath,
  CatalogSpecSource,
  CatalogSpecValue,
  CatalogLastFileFields,
} from '@tmt/shared';
import { chunked } from '../../common/lists/chunked.js';
import type { Tx } from '../../prisma/prisma.service.js';

/*
 * The writes of an import that touch many rows with other values each. They are plain SQL for that,
 * and because what a file said is no change by a person: a row where only that is new keeps its
 * `updated_at` and `updated_by`, so an open form can still be saved.
 */

/** Rows in one JSON parameter. */
const JSON_ROWS = 5000;

export interface SpecCell {
  modelId: number;
  functionId: number;
  controlPath: CatalogControlPath;
  value: CatalogSpecValue;
  workbookValue: CatalogSpecValue;
  source: CatalogSpecSource;
}

/** Adds the spec values, or changes those that are there. */
export async function upsertSpecs(
  tx: Tx,
  userId: number,
  cells: readonly SpecCell[],
): Promise<void> {
  const now = new Date();
  for (const part of chunked(cells, JSON_ROWS)) {
    await tx.$executeRaw`
      INSERT INTO catalog_specs AS s (model_id, function_id, control_path, value, workbook_value,
        source, created_by_id, updated_by_id, created_at, updated_at)
      SELECT "modelId", "functionId", "controlPath", value, "workbookValue", source,
        ${userId}, ${userId}, ${now}, ${now}
      FROM jsonb_to_recordset(${JSON.stringify(part)}::jsonb) AS x("modelId" int,
        "functionId" int, "controlPath" catalog_control_path, value catalog_spec_value,
        "workbookValue" catalog_spec_value, source catalog_spec_source)
      ON CONFLICT (model_id, control_path, function_id) DO UPDATE SET
        value = EXCLUDED.value,
        workbook_value = EXCLUDED.workbook_value,
        source = EXCLUDED.source,
        updated_by_id = CASE WHEN s.value = EXCLUDED.value
          THEN s.updated_by_id ELSE EXCLUDED.updated_by_id END,
        updated_at = CASE WHEN s.value = EXCLUDED.value
          THEN s.updated_at ELSE EXCLUDED.updated_at END`;
  }
}

/** What the file said of a model that is there; every value is the whole new one. */
export interface RememberedModel {
  id: number;
  swId: string | null;
  eepromId: string | null;
  fields: CatalogLastFileFields | null;
  /** The file has the model again. */
  found: boolean;
}

export async function rememberModels(tx: Tx, models: readonly RememberedModel[]): Promise<void> {
  for (const part of chunked(models, JSON_ROWS)) {
    await tx.$executeRaw`
      UPDATE catalog_models AS m SET
        workbook_sw_id = x."swId",
        workbook_eeprom_id = x."eepromId",
        workbook_fields = x.fields,
        missing_since_import_id = CASE WHEN x.found THEN NULL ELSE m.missing_since_import_id END
      FROM jsonb_to_recordset(${JSON.stringify(part)}::jsonb)
        AS x(id int, "swId" text, "eepromId" text, fields jsonb, found boolean)
      WHERE m.id = x.id`;
  }
}

export async function markMissing(tx: Tx, importId: number, modelIds: number[]): Promise<void> {
  if (modelIds.length === 0) return;
  await tx.$executeRaw`
    UPDATE catalog_models SET missing_since_import_id = ${importId}
    WHERE id = ANY(${modelIds}::int[])`;
}
