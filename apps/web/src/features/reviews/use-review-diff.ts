import type { CaseVersionDTO, FieldDef, TestCaseDTO } from '@tmt/shared';
import { useMemo } from 'react';
import { useProject } from '@/providers/project-provider';
import { useCaseVersions } from '@/services/library';
import { diffCase, type ReviewDiff } from './review-case-model';

/**
 * The picked case against an older version (default: the one just before). `olds` are the older
 * versions, newest first, for the "Compare with" menu; `diff` is null until the versions load or
 * when there is nothing older.
 */
export function useReviewDiff(
  testCase: TestCaseDTO,
  fieldDefs: FieldDef[],
  comparedVersion: number | null,
) {
  const { projectId } = useProject();
  const query = useCaseVersions(projectId, testCase.id);
  const list = query.data;
  const result = useMemo(() => {
    const [newest, ...olds] = list ?? [];
    const diffAgainst = (v: CaseVersionDTO) =>
      newest ? diffCase(testCase, newest.data, v.data, fieldDefs) : null;
    // By default: the newest older version that differs in content (a version that only moved the
    // case through the review workflow tells the reviewer nothing).
    const was: CaseVersionDTO | null =
      olds.find((v) => v.version === comparedVersion) ??
      olds.find((v) => (diffAgainst(v)?.changes.length ?? 0) > 0) ??
      olds[0] ??
      null;
    const diff: ReviewDiff | null = was ? diffAgainst(was) : null;
    return { olds, was, diff };
  }, [list, comparedVersion, testCase, fieldDefs]);
  return { query, ...result };
}
