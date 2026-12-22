import { ALL_TABLES } from '@tmt/database';
import { catalogWorkbook, type CatalogWorkbookOptions } from '@tmt/excel/testing';
import type {
  CatalogImportDecisionsInput,
  CatalogImportDetailDTO,
  CatalogImportPreviewDTO,
  CatalogModelDetailDTO,
  CatalogModelDTO,
} from '@tmt/shared';
import type { Test } from 'supertest';
import { expectBody, uploadAs, type Client, type TestApp } from './helpers.js';

export const IMPORTS = '/catalog/imports';

/** An import compares the whole catalog, so each test starts with an empty one. */
export async function emptyCatalog({ prisma }: TestApp): Promise<void> {
  const tables = ALL_TABLES.filter(
    (name) => name.startsWith('catalog_') || name === 'activity_log',
  );
  await prisma.db.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables.map((name) => `"${name}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
}

export type Decisions = CatalogImportDecisionsInput;

/** The import as one person does it. */
export function importsAs(t: TestApp, client: Client) {
  const file = (content: Buffer) => ({ name: 'models.xlsx', content });

  const previewRequest = (content: Buffer, decisions?: Decisions): Test =>
    uploadAs(t, client, `${IMPORTS}/preview`, {
      file: file(content),
      ...(decisions && { fields: { decisions: JSON.stringify(decisions) } }),
    });

  const preview = async (content: Buffer, decisions?: Decisions) =>
    expectBody<CatalogImportPreviewDTO>(await previewRequest(content, decisions), 200);

  const confirmRequest = (content: Buffer, fingerprint: string, decisions: Decisions = {}): Test =>
    uploadAs(t, client, IMPORTS, {
      file: file(content),
      fields: { fingerprint, decisions: JSON.stringify(decisions) },
    });

  /** Preview and confirm; the answers may depend on what is asked. */
  const run = async (
    content: Buffer,
    answers: Decisions | ((p: CatalogImportPreviewDTO) => Decisions) = {},
  ) => {
    const asked = await preview(content);
    const decisions = typeof answers === 'function' ? answers(asked) : answers;
    const res = await confirmRequest(content, asked.fingerprint, decisions);
    return expectBody<CatalogImportDetailDTO>(res, 201);
  };

  const modelByCode = async (code: string) => {
    const all = expectBody<CatalogModelDTO[]>(await client.get('/catalog/models'), 200);
    const model = all.find((m) => m.code === code);
    if (!model) throw new Error(`no model ${code}`);
    return expectBody<CatalogModelDetailDTO>(await client.get(`/catalog/models/${model.id}`), 200);
  };

  return { previewRequest, preview, confirmRequest, run, modelByCode };
}

export type Imports = ReturnType<typeof importsAs>;

/** Adds every unknown function, keeps missing models apart, and answers IDs with `ids`. */
export const answerAll =
  (ids: Decisions['ids'] = []) =>
  (p: CatalogImportPreviewDTO): Decisions => ({
    headers: p.headers.map(({ headerKey, canAdd, markCount }) => ({
      headerKey,
      action: canAdd && markCount > 0 ? 'add' : 'ignore',
    })),
    missing: p.missing.map(({ modelId }) => ({ modelId, action: 'keep' })),
    ids,
  });

/** All IDs are left out. */
export const leaveOut = (p: CatalogImportPreviewDTO): Decisions =>
  answerAll(p.ids.map(({ code }) => ({ code, action: 'leave_out' })))(p);

/** What a person would have to look at. */
export const newsOf = (p: CatalogImportPreviewDTO) => ({
  changes: p.changes,
  questions: [...p.headers, ...p.missing, ...p.ids],
  problems: p.problems,
});
export const NOTHING = { changes: [], questions: [], problems: [] };

type Models = NonNullable<CatalogWorkbookOptions['models']>;
export type SheetModel = NonNullable<Models[number]>;

/** A workbook with these models and the usual columns. */
export const workbook = (
  models: readonly SheetModel[],
  options: Omit<CatalogWorkbookOptions, 'models'> = {},
) => catalogWorkbook({ ...options, models });
