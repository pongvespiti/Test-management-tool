/** Small text helpers of the model workbook reader. */

/** Soft hyphen, zero width characters, direction marks and emoji variation selectors. */
const INVISIBLE = /\u00ad|[\u200b-\u200f]|\u2060|\ufe0e|\ufe0f|\ufeff/g;

/**
 * Control characters but tab and line end (Excel writes them as `_x0000_`), and half characters: no
 * cell shows them, and the database refuses some.
 */
const UNPRINTABLE = /\p{Surrogate}|(?![\t\n\r])\p{Cc}/gu;

/** Without invisible characters and the space around the text, also non-breaking space. */
export const cleanText = (text: string): string =>
  text.replace(UNPRINTABLE, '').replace(INVISIBLE, '').trim();

/** What a formula shows when it failed. */
const EXCEL_ERROR = /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NULL!|NUM!|SPILL!|CALC!)$/i;
export const isExcelError = (text: string): boolean => EXCEL_ERROR.test(text);

/** Only dashes: people write them for "nothing". */
export const isDash = (text: string): boolean => /^[-\u2010-\u2015]+$/.test(text);

const MAX_WARNING_TEXT = 200;
/** A cell text as a warning quotes it. */
export const quoted = (text: string): string =>
  text.slice(0, MAX_WARNING_TEXT).replace(/\p{Surrogate}$/u, '');
