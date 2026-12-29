import { MAX_API_TOKEN_DAYS, MAX_PAGE_SIZE, TEAM_ASSIGN_HARD_MAX } from '@tmt/shared';
import { z } from 'zod';

const boolish = z
  .union([z.boolean(), z.string()])
  .transform((v) =>
    typeof v === 'boolean' ? v : ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase()),
  );

/** Optional variable: an empty value (`KEY=` in .env) counts as "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.optional(),
  );

/** Comma list of row counts 1–`max` (a "Rows per page" list), sorted, without twins. */
const rowCounts = (max: number) =>
  z.string().transform((v, ctx) => {
    const list = v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);
    if (list.length === 0 || list.some((n) => !Number.isInteger(n) || n < 1 || n > max)) {
      ctx.addIssue({
        code: 'custom',
        message: `Expected whole numbers between 1 and ${max}, comma separated`,
      });
      return z.NEVER;
    }
    return [...new Set(list)].sort((a, b) => a - b);
  });

/** Comma list of whole days 1–`max`, sorted, without twins. */
const days = (max: number) =>
  z.string().transform((v, ctx) => {
    const list = v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);
    if (list.length === 0 || list.some((d) => !Number.isInteger(d) || d < 1 || d > max)) {
      ctx.addIssue({
        code: 'custom',
        message: `Expected whole days between 1 and ${max}, comma separated`,
      });
      return z.NEVER;
    }
    return [...new Set(list)].sort((a, b) => a - b);
  });

const dayList = days(365);
const tokenDayList = days(MAX_API_TOKEN_DAYS);

const csv = z.string().transform((v) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

/**
 * Every setting of the API comes from the environment (`.env` in development). Defaults are
 * safe for a single on-prem server; see `.env.example` for documentation of each variable.
 */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    API_HOST: z.string().default('0.0.0.0'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    /** Browser origins allowed to call the API with cookies (the Next.js app). */
    WEB_ORIGINS: csv.default(['http://localhost:3000']),
    /** External base URL of the web app (links in Jira issues, e-mails). */
    PUBLIC_URL: optional(z.url()),
    TRUST_PROXY: boolish.default(false),
    DATA_DIR: z.string().default('./data'),
    MAX_UPLOAD_MB: z.coerce.number().positive().max(2047).default(25),
    /** Evidence attachments (photos, videos) are streamed to disk, so they may be much larger. */
    MAX_ATTACHMENT_MB: z.coerce.number().positive().max(2047).default(500),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    SWAGGER_ENABLED: boolish.default(true),
    // sessions & sign-in
    SESSION_COOKIE_NAME: z
      .string()
      .regex(/^[A-Za-z0-9_-]+$/)
      .default('tmt_session'),
    COOKIE_SECURE: boolish.default(false),
    SESSION_IDLE_HOURS: z.coerce.number().positive().default(12),
    SESSION_MAX_DAYS: z.coerce.number().positive().default(7),
    LOGIN_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(20),
    LOGIN_MAX_FAILED: z.coerce.number().int().min(1).default(5),
    LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).default(15),
    INITIAL_ADMIN_USERNAME: z.string().trim().min(3).default('admin'),
    INITIAL_ADMIN_PASSWORD: optional(z.string().min(8)),
    // domain defaults
    DEFAULT_DOC_NO_PATTERN: z.string().trim().min(1).default('{YY}TR-TEAM-{MM}-{SEQ}'),
    REPORT_TIMEZONE: z
      .string()
      .default('Asia/Bangkok')
      .refine((tz) => {
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: tz });
          return true;
        } catch {
          return false;
        }
      }, 'Unknown IANA time zone'),
    /** Report period choices (days) and the one chosen by default (must be in the list). */
    REPORT_PERIOD_DAYS: dayList.default([7, 14, 30, 90]),
    REPORT_DEFAULT_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    /** Expiry choices (days) of a new API token and the one chosen by default (must be in the list). */
    TOKEN_EXPIRY_DAYS: tokenDayList.default([30, 90, 365]),
    TOKEN_DEFAULT_EXPIRY_DAYS: z.coerce.number().int().min(1).max(MAX_API_TOKEN_DAYS).default(90),
    /** How often the web asks for new notifications, in seconds. */
    NOTIFICATION_POLL_SECONDS: z.coerce.number().int().min(10).max(3600).default(60),
    /** How often the web sends a result again that could not be saved, in seconds. */
    RESULT_RETRY_SECONDS: z.coerce.number().int().min(5).max(600).default(15),
    /** How long "Undo" is offered after a result was saved, in seconds (0 = not offered). */
    RESULT_UNDO_SECONDS: z.coerce
      .number()
      .int()
      .refine((v) => v === 0 || (v >= 3 && v <= 60), 'Use 0 (off) or 3 to 60 seconds')
      .default(10),
    /** "Rows per page" choices of the big lists and the one used by default (must be in the list). */
    LIST_PAGE_SIZES: optional(rowCounts(MAX_PAGE_SIZE)).transform((v) => v ?? [25, 50, 100]),
    LIST_DEFAULT_PAGE_SIZE: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(25),
    /** Most runs one assignment request of the Team page takes. */
    TEAM_ASSIGN_MAX_RUNS: z.coerce.number().int().min(1).max(TEAM_ASSIGN_HARD_MAX).default(200),
    REMINDER_SWEEP_MINUTES: z.coerce.number().int().min(0).max(1440).default(15),
    /** Minutes without activity before the case timer pauses by itself (0 = never). */
    TIMER_IDLE_MINUTES: z.coerce.number().int().min(0).max(240).default(10),
    /** Years from today the calendar of a date field goes when the field has no last day of its own. */
    DATE_YEARS_AHEAD: z.coerce.number().int().min(1).max(100).default(10),
    DEVICE_HELD_REMINDER_DAYS: z.coerce.number().int().min(1).max(365).default(3),
    /** Key material for sealing integration secrets (≥ 32 chars); generated into DATA_DIR if unset. */
    APP_SECRET: optional(z.string().min(32)),
  })
  .refine((e) => e.REPORT_PERIOD_DAYS.includes(e.REPORT_DEFAULT_DAYS), {
    path: ['REPORT_DEFAULT_DAYS'],
    message: 'Must be one of REPORT_PERIOD_DAYS',
  })
  .refine((e) => e.TOKEN_EXPIRY_DAYS.includes(e.TOKEN_DEFAULT_EXPIRY_DAYS), {
    path: ['TOKEN_DEFAULT_EXPIRY_DAYS'],
    message: 'Must be one of TOKEN_EXPIRY_DAYS',
  })
  .refine((e) => e.LIST_PAGE_SIZES.includes(e.LIST_DEFAULT_PAGE_SIZE), {
    path: ['LIST_DEFAULT_PAGE_SIZE'],
    message: 'Must be one of LIST_PAGE_SIZES',
  });

export type Env = z.infer<typeof envSchema>;
