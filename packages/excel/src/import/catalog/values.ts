/** The cells that are not marks: how the text of each field is read. */
import {
  CATALOG_LIMITS,
  isCatalogId,
  isMarketCode,
  normalizeCatalogId,
  normalizeCatalogName,
  normalizeMarkets,
  type CatalogWorkbookFields,
} from '@tmt/shared';
import { canon } from '../synonyms';
import type { ShownText } from './sheet';
import { isDash } from './text';

/** Null = the text cannot be read. */
type Reader<T> = (shown: ShownText) => T | null;

const keys = (...texts: string[]) => new Set(texts.map(canon));
const NOT_FOUND = keys('Not found', 'Not found yet', 'ไม่พบ', 'ยังไม่พบ');
/** The ID rules would take these words for an ID. */
const NO_ID = keys('N/A', 'TBD', 'TBC', 'TBA', 'None', 'Nil', 'Unknown', 'Pending', 'Same');

/** '' = blank or "Not found". */
export const readUnitId: Reader<string> = ({ text, sure }) => {
  const key = canon(text);
  if (text === '' || NOT_FOUND.has(key)) return '';
  // Two IDs on two lines would become one.
  if (!sure || NO_ID.has(key) || key.includes('notfound') || /[\r\n]/.test(text)) return null;
  const id = normalizeCatalogId(text);
  return isCatalogId(text) && id.length <= CATALOG_LIMITS.maxUnitId ? id : null;
};

const line =
  (max: number): Reader<string> =>
  ({ text, sure }) => {
    if (text === '' || isDash(text)) return '';
    const value = normalizeCatalogName(text);
    return sure && value.length <= max ? value : null;
  };

const word =
  <T>(words: readonly (readonly [T, ReadonlySet<string>])[], blank: T): Reader<T> =>
  ({ text }) => {
    if (text === '' || isDash(text)) return blank;
    return words.find(([, known]) => known.has(canon(text)))?.[0] ?? null;
  };

const BUILT_IN = keys('Built in', 'Built-in', 'ในตัว', 'ติดตั้งในตัว', 'มีในตัว');
const OPTION = keys(
  'Option',
  'Optional',
  'Options',
  'อุปกรณ์เสริม',
  'ตัวเลือก',
  'ออปชัน',
  'ออปชั่น',
);
const NEW = keys('New', 'New model', 'ใหม่', 'รุ่นใหม่');
const CURRENT = keys('Cur', 'Current', 'Current model', 'ปัจจุบัน', 'รุ่นปัจจุบัน');

const readRemoteLine = line(CATALOG_LIMITS.maxRemoteCode);

/** The fields that have one value; `marketStatus` '' = blank. */
export const FIELD_READERS = {
  gen: line(CATALOG_LIMITS.maxGen),
  fitment: word<NonNullable<CatalogWorkbookFields['fitment']>>(
    [
      ['built_in', BUILT_IN],
      ['option', OPTION],
    ],
    'unknown',
  ),
  marketStatus: word<NonNullable<CatalogWorkbookFields['marketStatus']> | ''>(
    [
      ['new', NEW],
      ['current', CURRENT],
    ],
    '',
  ),
  remoteCode: (shown: ShownText) => (NOT_FOUND.has(canon(shown.text)) ? '' : readRemoteLine(shown)),
} satisfies { [K in keyof CatalogWorkbookFields]: Reader<string> };

/** One or several codes in a cell; null = one of them is not a market code. */
export function readMarkets({ text }: ShownText): string[] | null {
  if (text === '' || isDash(text)) return [];
  const codes = text.split(/[,;/|+&\r\n]+/).filter((part) => part.trim() !== '');
  return codes.every(isMarketCode) ? normalizeMarkets(codes) : null;
}
