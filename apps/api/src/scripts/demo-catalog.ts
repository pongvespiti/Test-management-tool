/** Fictional AC models for `pnpm db:seed`. Nothing here comes from a real product. */
import type { CatalogMarketStatus, CatalogSetDTO } from '@tmt/shared';

export const DEMO_SIZES: readonly number[] = [18, 20, 22, 25, 35, 50, 60, 71];

/** A set a class uses from `validFrom` on (null = not known) until the next one of its list. */
export interface DemoSet extends Omit<CatalogSetDTO, 'id'> {
  validFrom: string | null;
}

export interface DemoModel {
  code: string;
  markets: string[];
  marketStatus: CatalogMarketStatus;
  gen: string;
  remark?: string;
  /** Sizes of its classes. */
  sizes: readonly number[];
  /** Classes with another status than the model. */
  classStatus?: Readonly<Record<number, CatalogMarketStatus>>;
  /** SW/EEPROM sets by size, the oldest first; a class that is not named has none. */
  classSets?: Readonly<Record<number, readonly DemoSet[]>>;
}

const demoSet = (
  [swIndoor, swOutdoor, eepromIndoor, eepromOutdoor]: [string, string, string, string],
  label: DemoSet['label'],
  validFrom: string | null,
): DemoSet => ({ swIndoor, swOutdoor, eepromIndoor, eepromOutdoor, label, validFrom });

export const DEMO_MODELS: readonly DemoModel[] = [
  {
    code: 'ACK**A',
    markets: ['TH'],
    marketStatus: 'current',
    gen: 'Gen 3',
    sizes: [18, 25, 35, 50],
  },
  {
    code: 'ACL**C',
    markets: ['TW'],
    marketStatus: 'discontinued',
    gen: 'Gen 3',
    remark: 'Replaced by ACR**J',
    sizes: [22, 35],
  },
  {
    code: 'ACQ**H',
    markets: ['TH', 'VN'],
    marketStatus: 'discontinued',
    gen: 'Gen 4',
    sizes: [25, 35],
  },
  {
    code: 'ACK**D',
    markets: ['TH', 'VN'],
    marketStatus: 'current',
    gen: 'Gen 4',
    sizes: [20, 25, 35, 50, 60],
    classSets: {
      // The same indoor SW as ACU35X.
      35: [demoSet(['SW-4120', 'SW-5118', 'EE-2207', 'EE-3305'], 'final', null)],
    },
  },
  { code: 'ACR**J', markets: ['TW'], marketStatus: 'current', gen: 'Gen 3', sizes: [22, 35, 71] },
  { code: 'ACN**F', markets: ['TW'], marketStatus: 'new', gen: 'Gen 5', sizes: [35] },
  {
    code: 'ACU**X',
    markets: ['TH', 'TW'],
    marketStatus: 'current',
    gen: 'Gen 4',
    sizes: [25, 35, 50, 60],
    classStatus: { 60: 'new' },
    // Class 60 has none.
    classSets: {
      25: [demoSet(['SW-4121', 'SW-5120', 'EE-2210', 'EE-3310'], 'final', '2026-12-18')],
      35: [
        demoSet(['SW-4119', 'SW-5119', 'EE-2213', 'EE-3310'], 'develop', '2026-11-14'),
        demoSet(['SW-4120', 'SW-5120', 'EE-2214', 'EE-3310'], 'final', '2026-11-26'),
      ],
      50: [demoSet(['SW-4122', '', 'EE-2218', ''], 'develop', '2026-12-08')],
    },
  },
];
