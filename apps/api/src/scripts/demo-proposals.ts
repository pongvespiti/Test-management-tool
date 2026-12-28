/** Fictional requests to change model data for `pnpm db:seed`, and the second project one comes from. */
import type { CatalogIds, CatalogProposalKind, CatalogSetLabel } from '@tmt/shared';

/** A project the other demo accounts are not in: they see its request without the run's project. */
export const DEMO_SECOND_PROJECT = {
  key: 'DEMO2',
  name: 'Air quality sensor (demo)',
  description: 'Demo data: a second project, to show what people of another project may see',
  docNoPattern: '{YY}TR-DEMO2-{MM}-{SEQ}',
} as const;

/** The only member of the second project besides the administrator. */
export const DEMO_SECOND_TESTER = {
  username: 'demo.tester2',
  displayName: 'Demo Tester Two',
} as const;

export const DEMO_SECOND_RUN = {
  planDocNo: '26TR-DEMO2-12-001',
  code: 'RUN-1',
  testedDate: '2026-12-21',
  environment: { 'Unit model': 'Model C', 'Wi-Fi adapter': 'Adapter B' },
} as const;

/** Test dates of the runs of the first project that the requests and the readings name. */
export const DEMO_TESTED_RUNS: Readonly<Record<string, string>> = {
  'RUN-3': '2026-12-12',
  'RUN-4': '2026-12-22',
  'RUN-5': '2026-12-20',
  'RUN-6': '2026-12-18',
  'RUN-7': '2026-12-11',
};

export interface DemoProposal {
  classCode: string;
  kind: CatalogProposalKind;
  ids: CatalogIds;
  label: CatalogSetLabel;
  note: string;
  /** Code of a run of the first project; null = `DEMO_SECOND_RUN`, sent by its tester. */
  run: string | null;
  /** The tester saves the unit in the run; left out = sent from the Classes tab. */
  fromReading?: true;
  /** How it ended; left out = it waits. */
  end?: { how: 'approve' } | { how: 'reject' | 'withdraw'; note: string };
}

const ids = (
  swIndoor: string,
  swOutdoor: string,
  eepromIndoor: string,
  eepromOutdoor: string,
): CatalogIds => ({ swIndoor, swOutdoor, eepromIndoor, eepromOutdoor });

/** In the order they are sent. */
export const DEMO_PROPOSALS: readonly DemoProposal[] = [
  {
    classCode: 'ACL35C',
    kind: 'new_configuration',
    ids: ids('SW-4102', 'SW-5102', 'EE-2191', 'EE-3291'),
    label: 'develop',
    note: 'Read from the unit before the test. The class had no IDs yet.',
    run: 'RUN-7',
    end: { how: 'approve' },
  },
  {
    classCode: 'ACU25X',
    kind: 'new_configuration',
    ids: ids('SW-4129', 'SW-5120', 'EE-2210', 'EE-3310'),
    label: 'develop',
    note: 'The unit shows another indoor SW.',
    run: 'RUN-6',
    fromReading: true,
    end: { how: 'reject', note: 'This is the SW of the remote. Read the ID of the unit again.' },
  },
  {
    classCode: 'ACU50X',
    kind: 'id_correction',
    ids: ids('SW-4122', '', 'EE-2281', ''),
    label: 'develop',
    note: 'The EEPROM ID of the unit differs from the record.',
    run: 'RUN-6',
    end: { how: 'withdraw', note: 'I read the number wrong.' },
  },
  {
    classCode: 'ACU35X',
    kind: 'id_correction',
    ids: ids('SW-4120', 'SW-5120', 'EE-2241', ''),
    label: 'final',
    note: 'The last two digits of the EEPROM ID were swapped when it was recorded.',
    run: 'RUN-5',
    fromReading: true,
  },
  {
    classCode: 'ACU60X',
    kind: 'new_configuration',
    ids: ids('SW-4123', 'SW-5123', 'EE-2219', ''),
    label: 'develop',
    note: 'First set of this class. The outdoor EEPROM could not be read.',
    run: null,
    fromReading: true,
  },
];

/** Units of runs of the first project that need no request. */
export const DEMO_UNITS = {
  /** The current set of the class. */
  known: { run: 'RUN-4', classCode: 'ACU35X', label: 'final' },
  /** A copy of that run: its IDs are offered until somebody confirms them. */
  copy: { of: 'RUN-4', code: 'RUN-9' },
  /** Read as it was recorded, then the record was corrected. */
  corrected: {
    run: 'RUN-3',
    classCode: 'ACR35J',
    recorded: ids('SW-4140', 'SW-5140', 'EE-2261', 'EE-3340'),
    right: ids('SW-4140', 'SW-5140', 'EE-2216', 'EE-3340'),
    validFrom: '2026-12-01',
    reason: 'Two digits of the EEPROM ID were swapped when it was recorded.',
  },
} as const;
