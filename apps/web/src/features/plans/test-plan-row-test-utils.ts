import type { TestPlanItemDTO } from '@tmt/shared';

/** A test plan row with one linked suite and nothing typed by hand. */
export function makeRow(o: Partial<TestPlanItemDTO> = {}): TestPlanItemDTO {
  const shown = { device: '', pic: 'Alice Tester', result: 'PASS', docNo: '' };
  return {
    id: 11,
    no: '1.1',
    subTopic: 'Unit operation test',
    purpose: 'Confirm unit operation',
    category: '1. Offline\n2. Online',
    environment: 'Remote to unit',
    device: '',
    pic: '',
    result: '',
    docNo: '',
    remark: '',
    notTested: false,
    suiteIds: [1],
    generated: shown,
    shown,
    pictures: { environment: [], device: [] },
    runs: 1,
    deviceTable: null,
    generatedDeviceTable: { columns: [], rows: [] },
    deviceRuns: [],
    deviceTableEdited: null,
    leadReviewed: null,
    managerReviewed: null,
    ...o,
  };
}
