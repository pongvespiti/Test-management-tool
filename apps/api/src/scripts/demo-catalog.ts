/** Fictional AC models for `pnpm db:seed`. Nothing here comes from a real product. */
import type { CatalogMarketStatus } from '@tmt/shared';

export const DEMO_SIZES: readonly number[] = [18, 20, 22, 25, 35, 50, 60, 71];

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
}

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
  },
];
