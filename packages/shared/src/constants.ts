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

/** Largest record id: ids are 32-bit integers in the database. */
export const MAX_ID = 2_147_483_647;

/** Default page size of paged lists (`?page&pageSize`). */
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 500;

/** Most environment rows a run, session or suite template may have. */
export const MAX_ENV_ROWS = 80;
/** Longest note of one device-library item. */
export const MAX_LIBRARY_NOTE = 500;
/** Longest title of an "Other work" request to a technician. */
export const MAX_STAND_REQUEST_TITLE = 120;
/** Builds side by side in the "By build" report (at least two). */
export const MAX_MATRIX_BUILDS = 8;
/** Most fixing teams one project may define. */
export const MAX_DEFECT_TEAMS = 30;
/** Filter and facet value of the defects sent to no fixing team (`?fixingTeamId=none,3`). */
export const NO_FIXING_TEAM = 'none';
/** Filter and facet value of the defects with no assignee (`?assigneeId=none,3`). */
export const NO_ASSIGNEE = 'none';
/** A defect open longer than this many days is "stuck" unless the project sets another number. */
export const DEFAULT_DEFECT_STUCK_DAYS = 3;
/** Range of the project's "stuck after N days" setting. */
export const MIN_DEFECT_STUCK_DAYS = 1;
export const MAX_DEFECT_STUCK_DAYS = 365;
/** Most people one fixing team may list (the lead included). */
export const MAX_DEFECT_TEAM_MEMBERS = 50;
/** Most custom fields one suite may define. */
export const MAX_SUITE_FIELDS = 40;
/** Environment values a suite can pin to the head of the run page. */
export const MAX_ENV_PINS = 4;

/** Most steps one test case, and one shared step, may have. */
export const MAX_CASE_STEPS = 200;
export const MAX_SHARED_STEPS = 100;
/**
 * Share of the Test run page's width the case list takes (the rest is the case panel), in percent.
 * The page lets the person drag the divider between `min` and `max` (arrow keys move by `step`).
 */
export const RUN_LIST_PERCENT = { min: 25, max: 60, default: 40, step: 5 } as const;
/** Cases in one case set (the same as one explicit run selection). */
export const MAX_CASE_SET_CASES = 5000;
/** Most files that can be copied into a defect when it is logged from a run case. */
export const MAX_DEFECT_COPY_ATTACHMENTS = 20;
/** Most API tokens one account may hold at the same time. */
export const MAX_ACTIVE_TOKENS = 20;
/** Rows of the full notifications list and of the bell preview. */
export const NOTIFICATION_PAGE_SIZE = 100;
export const NOTIFICATION_PREVIEW_SIZE = 8;
/** Hits of the header search box and of the “link cases” dialog. */
export const CASE_SEARCH_HITS = 8;
export const CASE_LINK_HITS = 20;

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

/** Limits of the product catalog (AC models, classes, sizes, SW/EEPROM sets, functions). */
export const CATALOG_LIMITS = {
  /** Longest model code, the two stars included. */
  maxModelCode: 40,
  maxGen: 40,
  maxRemark: 1000,
  /** Most markets one model may be sold in. */
  maxMarkets: 50,
  minMarketCode: 2,
  maxMarketCode: 10,
  minSize: 1,
  maxSize: 999,
  /** Longest SW or EEPROM ID. */
  maxUnitId: 40,
  /** Longest reason of a correction. */
  maxReason: 500,
  /** Earliest start of a set; an older date is a typing mistake. */
  minStartDate: '1990-01-01',
  /** Longest name of a function or server feature, English and Thai each. */
  maxFunctionName: 80,
  maxFunctionGroup: 60,
  maxRemoteCode: 80,
  maxManualUrl: 1000,
  /** Longest search text of Function support; its Excel export takes no more. */
  maxSearch: 200,
  /** Most ticked models of Function support that Compare functions shows side by side. */
  maxCompareModels: 20,
  /** Longest text of a change point; its reason has `maxReason`. */
  maxChangePointText: 500,
  /** Most change points of one set. */
  maxChangePoints: 50,
  /** Longest name of an app version as it is typed. */
  maxVersionName: 20,
  /** Most models one save of the app support may name. */
  maxAppSupportModels: 500,
  /** Cards the column Supported of the App support plan shows before "Show all". */
  boardCardsShown: 4,
} as const;

/** The choice "Not set" of a filter and of a new plan. It is no status: a record is removed. */
export const CATALOG_APP_NOT_SET = 'not_set';

/** Most class codes named in `CatalogSetLabelDetails`. */
export const CATALOG_SET_LABEL_CLASSES = 5;

/** Runs a sentence names before "and 12 more". */
export const RUN_UNIT_NAMED_RUNS = 3;
/** Runs the question before a plan is completed lists before it only says how many more. */
export const RUN_UNIT_CHECK_RUNS = 10;

/** Most classes one correction of a set, or its change to Final, may name. */
export const MAX_CATALOG_CORRECTION_CLASSES = 1000;

/** Most functions one change point may name, so that "All functions" always fits. */
export const MAX_CATALOG_CHANGE_POINT_FUNCTIONS = 1000;

/** Most cells one save of a model's spec may change. */
export const MAX_CATALOG_SPEC_CHANGES = 2000;

/** Most cells one save of the spec of several models may change. */
export const MAX_CATALOG_BULK_SPEC_CHANGES = 10_000;

/** Most values one save of the server features may change. */
export const MAX_CATALOG_SERVER_CHANGES = 5000;

/** Longest text of the value filters of one export of Function support. */
export const MAX_CATALOG_VALUE_FILTERS_TEXT = 4000;

/** Most choices one merge of two functions may send (one per model and control path). */
export const MAX_CATALOG_MERGE_CHOICES = 10_000;

/** Most models, function columns and spec cells the decisions of one Excel import may name. */
export const MAX_CATALOG_IMPORT_MODELS = 2000;
export const MAX_CATALOG_IMPORT_COLUMNS = 200;
export const MAX_CATALOG_IMPORT_CELLS = 10_000;

/** Longest key of a workbook header, group and name together; a longer one is not read. */
export const MAX_CATALOG_HEADER_KEY = 500;

/** Stable error codes of the catalog the web acts on; the shape of `details` is in `dto.ts`. */
export const CATALOG_ERRORS = {
  /** 409: someone saved first (`CatalogChangedDetails`). */
  changed: 'CATALOG_CHANGED',
  /** 409: a model or class with this code exists (`CatalogCodeTakenDetails`). */
  codeTaken: 'CATALOG_CODE_TAKEN',
  /** 409: the size is already in the list (`CatalogSizeTakenDetails`). */
  sizeTaken: 'CATALOG_SIZE_TAKEN',
  /** 409: something uses the record, it can only be retired (`CatalogInUseDetails`). */
  inUse: 'CATALOG_IN_USE',
  /** 422: a retired size cannot be chosen for a new class. */
  sizeRetired: 'CATALOG_SIZE_RETIRED',
  /** 422: only the first set of a class may have an unknown start. */
  startRequired: 'CATALOG_START_REQUIRED',
  /** 422: the class uses these four IDs already. */
  sameSet: 'CATALOG_SAME_SET',
  /** 409: the start does not fit between the other periods (`CatalogPeriodOverlapDetails`). */
  periodOverlap: 'CATALOG_PERIOD_OVERLAP',
  /** 409: the set exists, or would be made, with another label (`CatalogSetLabelDetails`). */
  setLabel: 'CATALOG_SET_LABEL',
  /** 422: a retired class, or one of a retired model, gets no new set. */
  classRetired: 'CATALOG_CLASS_RETIRED',
  /** 422: the spec of a retired model is not changed with others, nor its app support. */
  modelRetired: 'CATALOG_MODEL_RETIRED',
  /** 422: a correction that changes neither an ID nor the start. */
  nothingToCorrect: 'CATALOG_NOTHING_TO_CORRECT',
  /** 422: Change to Final for a set that is Final already. */
  notDevelop: 'CATALOG_NOT_DEVELOP',
  /** 422: Back to Develop for a set that is Develop already. */
  notFinal: 'CATALOG_NOT_FINAL',
  /** 422: Edit change points of a set whose change points were never reviewed. */
  notReviewed: 'CATALOG_NOT_REVIEWED',
  /** 409: the group has a function with this name (`CatalogFunctionNameTakenDetails`). */
  functionNameTaken: 'CATALOG_FUNCTION_NAME_TAKEN',
  /** 422: a retired function gets no new spec value and is not named in a change point again. */
  functionRetired: 'CATALOG_FUNCTION_RETIRED',
  /** 422: both functions have another value and one was not chosen (`CatalogMergeChoicesDetails`). */
  mergeChoices: 'CATALOG_MERGE_CHOICES',
  /** 422: a function cannot be merged into itself. */
  mergeSelf: 'CATALOG_MERGE_SELF',
  /** 422: the workbook has no column for the model code (`CatalogImportNoModelsDetails`). */
  importNoModels: 'CATALOG_IMPORT_NO_MODELS',
  /** 422: the workbook has the columns, but no model that can be read. */
  importEmpty: 'CATALOG_IMPORT_EMPTY',
  /** 409: the file or the catalog is not the one of the preview (`CatalogChangedDetails`). */
  importChanged: 'CATALOG_IMPORT_CHANGED',
  /** 422: an answer is missing or does not fit (`CatalogImportDecisionsDetails`). */
  importDecisions: 'CATALOG_IMPORT_DECISIONS',
  /** 409: the app version exists (`CatalogVersionTakenDetails`). */
  versionTaken: 'CATALOG_VERSION_TAKEN',
  /** 404: the app version of the path does not exist. */
  versionNotFound: 'CATALOG_VERSION_NOT_FOUND',
  /** 409: the release date stays while models are supported (`CatalogVersionSupportedDetails`). */
  versionSupported: 'CATALOG_VERSION_SUPPORTED',
  /** 422: a retired app version is not edited and not newly chosen. */
  versionRetired: 'CATALOG_VERSION_RETIRED',
  /** 422: a model cannot be planned for a released version. */
  versionReleased: 'CATALOG_VERSION_RELEASED',
  /** 422: a model cannot be supported since a version that is not released. */
  versionNotReleased: 'CATALOG_VERSION_NOT_RELEASED',
  /** 422: this change of the app support needs a reason (`appSupportChange`). */
  reasonRequired: 'CATALOG_REASON_REQUIRED',
  /** 422: an app version id in a body that does not exist. */
  badAppVersion: 'BAD_APP_VERSION',
  /** 404: the server feature does not exist (`CatalogServerRefusedDetails` of a save). */
  serverFeatureNotFound: 'CATALOG_SERVER_FEATURE_NOT_FOUND',
  /** 409: a server feature has this name (`CatalogServerFeatureTakenDetails`). */
  serverFeatureTaken: 'CATALOG_SERVER_FEATURE_TAKEN',
  /** 422: a retired server feature is not renamed and gets no value (`CatalogServerRefusedDetails`). */
  serverFeatureRetired: 'CATALOG_SERVER_FEATURE_RETIRED',
  /** 422: the model is not sold in the market of a value (`CatalogServerRefusedDetails`). */
  serverMarket: 'CATALOG_SERVER_MARKET',
  /** 404: the request does not exist. */
  proposalNotFound: 'CATALOG_PROPOSAL_NOT_FOUND',
  /** 409: a request for this class and these IDs waits (`CatalogProposalWaitingDetails`). */
  proposalWaiting: 'CATALOG_PROPOSAL_WAITING',
  /** 422: a request for a new set names IDs that the class uses or used already. */
  setKnown: 'CATALOG_SET_KNOWN',
  /** 422: a class without a set has nothing to correct. */
  noSet: 'CATALOG_NO_SET',
  /** 409: somebody else read a unit with these IDs too, so the sender cannot withdraw the request. */
  proposalShared: 'CATALOG_PROPOSAL_SHARED',
} as const;

/** Stable error codes of the unit of a run; the shape of `details` is in `dto-run-unit.ts`. */
export const RUN_UNIT_ERRORS = {
  /** 409: the unit is no longer the one the person saw (`RunUnitChangedDetails`). */
  changed: 'RUN_UNIT_CHANGED',
  /** 422: the reading needs an answer (`RunUnitAnswerDetails`). */
  answerRequired: 'RUN_UNIT_ANSWER_REQUIRED',
  /** 422: the chosen set is not one of the class, or an ID that was read is not its ID. */
  setDiffers: 'RUN_UNIT_SET_DIFFERS',
} as const;
