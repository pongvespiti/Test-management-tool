/** Protocol constants shared by the API and the web app (single source, never duplicated). */

/** Base path of the REST API. */
export const API_PREFIX = '/api/v1';

/**
 * CSRF defence (ADR-004): cookie-authenticated unsafe requests must carry this header/value.
 * Browsers cannot add custom headers to cross-site requests without a CORS preflight.
 */
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_HEADER_VALUE = 'tmt';

/** Personal API tokens start with this prefix (`Authorization: Bearer tmt_…`). */
export const API_TOKEN_PREFIX = 'tmt_';

/** Default page size of paged lists (`?page&pageSize`). */
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 500;

/** Most environment rows a run, session or suite template may have. */
export const MAX_ENV_ROWS = 80;
/** Most custom fields one suite may define. */
export const MAX_SUITE_FIELDS = 40;

/** Paper sizes (short side, long side) and page margins of a printed test plan, in millimetres. */
export const PRINT_PAPER_MM = { A4: [210, 297], A3: [297, 420] } as const;
export const PRINT_MARGIN_MM = { narrow: 5, normal: 10, wide: 18 } as const;

/** Colours offered as presets for the Device under test tables (`#RRGGBB`). */
export const COLOR_PRESETS = [
  '#1B365D',
  '#2B4A7C',
  '#2457D6',
  '#0F766E',
  '#2B8A3E',
  '#B45309',
  '#C92A2A',
  '#7048E8',
  '#5C6670',
  '#F1F3F5',
] as const;
