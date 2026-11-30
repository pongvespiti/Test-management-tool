import type { CaseSet } from '@tmt/database';
import {
  displayId,
  type CaseSetCaseDTO,
  type CaseSetDTO,
  type CaseStatus,
  type UserRef,
} from '@tmt/shared';

export type CaseSetRow = CaseSet & { suite: { name: string }; _count: { items: number } };

/** Row → DTO; `_count.items` counts the live cases only. */
export function toCaseSetDTO(row: CaseSetRow, users: Map<number, UserRef>): CaseSetDTO {
  return {
    id: row.id,
    suiteId: row.suiteId,
    suiteName: row.suite.name,
    name: row.name,
    description: row.description,
    caseCount: row._count.items,
    createdBy: row.createdById ? (users.get(row.createdById) ?? null) : null,
    updatedBy: row.updatedById ? (users.get(row.updatedById) ?? null) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface CaseSetCaseRow {
  id: number;
  suiteId: number;
  seq: number;
  code: string | null;
  title: string;
  status: CaseStatus;
  isDeleted: boolean;
}

export function toCaseSetCaseDTO(row: CaseSetCaseRow, prefix: string): CaseSetCaseDTO {
  return {
    id: row.id,
    suiteId: row.suiteId,
    displayId: displayId(prefix, row.seq),
    code: row.code,
    title: row.title,
    status: row.status,
    deleted: row.isDeleted,
  };
}
