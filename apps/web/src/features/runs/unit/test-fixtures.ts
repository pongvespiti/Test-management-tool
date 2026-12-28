/** Sample units of runs (not shipped: only `*.test.ts(x)` files import this module). */
import {
  placesNotRead,
  type CatalogIds,
  type CatalogRunRefDTO,
  type CatalogSetLabel,
  type RunUnitDTO,
} from '@tmt/shared';
import {
  LEAD,
  makeProposal,
  makeSet,
  makeSetClass,
  TESTER,
} from '@/features/catalog/test-fixtures';

const AT = '2026-12-20T03:00:00.000Z';
const WITHOUT_SET = ['not_recorded', 'unconfirmed', 'waiting', 'rejected', 'withdrawn'];

const { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor } = makeSet();
export const UNIT_IDS: CatalogIds = { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor };

/** The unit of run 7 (ACU25X, set 41) in the state `state`; `ids` = as read, `label` = as read. */
export function makeUnit({
  ids = UNIT_IDS,
  readLabel = 'final',
  ...overrides
}: Partial<RunUnitDTO> & { ids?: CatalogIds; readLabel?: CatalogSetLabel } = {}): RunUnitDTO {
  const state = overrides.state ?? 'known';
  const isEmpty = state === 'not_recorded';
  const hasSet = !WITHOUT_SET.includes(state);
  const status =
    state === 'approved_other'
      ? 'approved'
      : state === 'waiting' || state === 'rejected' || state === 'withdrawn' || state === 'approved'
        ? state
        : null;
  return {
    state,
    planCompleted: false,
    updatedAt: isEmpty ? null : AT,
    class: isEmpty ? null : makeSetClass(),
    reading:
      isEmpty || state === 'unconfirmed'
        ? null
        : {
            modelCode: 'ACU**X',
            classCode: 'ACU25X',
            ids,
            notRead: placesNotRead(ids),
            label: readLabel,
            labelAnswered: false,
            by: TESTER,
            at: AT,
          },
    set: hasSet ? makeSet() : null,
    label: hasSet ? 'final' : null,
    labelQuestion: false,
    finalSince: false,
    labelCorrected: false,
    correction: state === 'corrected_later' ? { by: LEAD, at: AT } : null,
    proposal: status && makeProposal({ status, createdAt: AT }),
    joined: false,
    offer:
      state === 'unconfirmed'
        ? { runId: 16, runCode: 'RUN-16', ids: UNIT_IDS, configurationId: 41 }
        : null,
    differences: [],
    envEntries: [],
    fromEnvironment: null,
    ...overrides,
  };
}

/** A run of ACU25X linked to set 41, as a member of its project sees it. */
export function makeRunRef(
  id: number,
  overrides: Partial<CatalogRunRefDTO> = {},
): CatalogRunRefDTO {
  return {
    evidenceNo: `E-${id}`,
    runCode: `RUN-${id}`,
    testedOn: '2026-12-10',
    classId: 250,
    classCode: 'ACU25X',
    setId: 41,
    label: 'final',
    planCompleted: false,
    place: {
      projectId: 3,
      projectKey: 'ACS',
      planId: 2,
      planDocNo: '26TR-TEAM-11-001',
      runId: id,
    },
    ...overrides,
  };
}
