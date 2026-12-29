import { describe, expect, it } from '@jest/globals';
import { AppConfig } from './app-config.js';

const base = { DATABASE_URL: 'postgresql://u@h/db' };

describe('AppConfig.fromEnv', () => {
  it('applies the documented defaults', () => {
    const c = AppConfig.fromEnv(base);
    expect(c).toMatchObject({
      nodeEnv: 'development',
      port: 4000,
      host: '0.0.0.0',
      webOrigins: ['http://localhost:3000'],
      sessionCookieName: 'tmt_session',
      cookieSecure: false,
      loginMaxFailed: 5,
      loginLockMinutes: 15,
      defaultDocNoPattern: '{YY}TR-TEAM-{MM}-{SEQ}',
      reportTimezone: 'Asia/Bangkok',
      reportPeriodDays: [7, 14, 30, 90],
      reportDefaultDays: 30,
      publicUrl: null,
      initialAdminPassword: null,
      appSecret: null,
    });
    expect(c.isProduction).toBe(false);
  });

  it('parses numbers, booleans and comma lists', () => {
    const c = AppConfig.fromEnv({
      ...base,
      NODE_ENV: 'production',
      API_PORT: '8080',
      COOKIE_SECURE: 'yes',
      TRUST_PROXY: '1',
      WEB_ORIGINS: 'https://a.example, https://b.example ,',
      MAX_UPLOAD_MB: '10',
      PUBLIC_URL: 'https://tmt.example.com/',
    });
    expect(c.port).toBe(8080);
    expect(c.cookieSecure).toBe(true);
    expect(c.trustProxy).toBe(true);
    expect(c.webOrigins).toEqual(['https://a.example', 'https://b.example']);
    expect(c.maxUploadBytes).toBe(10 * 1024 * 1024);
    expect(c.publicUrl).toBe('https://tmt.example.com');
    expect(c.isProduction).toBe(true);
  });

  it('treats empty optional values as not set', () => {
    const c = AppConfig.fromEnv({
      ...base,
      INITIAL_ADMIN_PASSWORD: '',
      APP_SECRET: '  ',
      PUBLIC_URL: '',
    });
    expect(c.initialAdminPassword).toBeNull();
    expect(c.appSecret).toBeNull();
    expect(c.publicUrl).toBeNull();
  });

  it('reads the report periods and checks the default is one of them', () => {
    const c = AppConfig.fromEnv({
      ...base,
      REPORT_PERIOD_DAYS: '90, 7,30',
      REPORT_DEFAULT_DAYS: '7',
    });
    expect(c.reportPeriodDays).toEqual([7, 30, 90]);
    expect(c.reportDefaultDays).toBe(7);
    expect(() => AppConfig.fromEnv({ ...base, REPORT_DEFAULT_DAYS: '45' })).toThrow(
      /REPORT_DEFAULT_DAYS.*one of REPORT_PERIOD_DAYS/,
    );
    expect(() => AppConfig.fromEnv({ ...base, REPORT_PERIOD_DAYS: '7,abc' })).toThrow(
      /REPORT_PERIOD_DAYS/,
    );
    expect(() => AppConfig.fromEnv({ ...base, REPORT_PERIOD_DAYS: '0,400' })).toThrow(
      /REPORT_PERIOD_DAYS/,
    );
  });

  it('reads the rows-per-page choices and checks the default is one of them', () => {
    expect(AppConfig.fromEnv(base).listPageSizes).toEqual([25, 50, 100]);
    expect(AppConfig.fromEnv(base).listDefaultPageSize).toBe(25);
    const c = AppConfig.fromEnv({
      ...base,
      LIST_PAGE_SIZES: '100, 20',
      LIST_DEFAULT_PAGE_SIZE: '20',
    });
    expect(c.listPageSizes).toEqual([20, 100]);
    expect(() => AppConfig.fromEnv({ ...base, LIST_DEFAULT_PAGE_SIZE: '30' })).toThrow(
      /LIST_DEFAULT_PAGE_SIZE.*one of LIST_PAGE_SIZES/,
    );
    expect(() => AppConfig.fromEnv({ ...base, LIST_PAGE_SIZES: '10,9999' })).toThrow(
      /LIST_PAGE_SIZES/,
    );
  });

  it('reads the token expiry choices and checks the default is one of them', () => {
    const c = AppConfig.fromEnv({
      ...base,
      TOKEN_EXPIRY_DAYS: '365, 7',
      TOKEN_DEFAULT_EXPIRY_DAYS: '7',
    });
    expect(c.tokenExpiryDays).toEqual([7, 365]);
    expect(c.tokenDefaultExpiryDays).toBe(7);
    const fresh = AppConfig.fromEnv(base);
    expect(fresh.tokenExpiryDays).toEqual([30, 90, 365]);
    expect(fresh.tokenDefaultExpiryDays).toBe(90);
    expect(() => AppConfig.fromEnv({ ...base, TOKEN_DEFAULT_EXPIRY_DAYS: '45' })).toThrow(
      /TOKEN_DEFAULT_EXPIRY_DAYS.*one of TOKEN_EXPIRY_DAYS/,
    );
    expect(() => AppConfig.fromEnv({ ...base, TOKEN_EXPIRY_DAYS: '30,4000' })).toThrow(
      /TOKEN_EXPIRY_DAYS/,
    );
  });

  it('reads the notification poll interval within its bounds', () => {
    expect(AppConfig.fromEnv(base).notificationPollSeconds).toBe(60);
    expect(
      AppConfig.fromEnv({ ...base, NOTIFICATION_POLL_SECONDS: '30' }).notificationPollSeconds,
    ).toBe(30);
    expect(() => AppConfig.fromEnv({ ...base, NOTIFICATION_POLL_SECONDS: '2' })).toThrow(
      /NOTIFICATION_POLL_SECONDS/,
    );
  });

  it('reads how many years ahead the date fields go', () => {
    expect(AppConfig.fromEnv(base).dateYearsAhead).toBe(10);
    expect(AppConfig.fromEnv({ ...base, DATE_YEARS_AHEAD: '3' }).dateYearsAhead).toBe(3);
    for (const bad of ['0', '101', '2.5']) {
      expect(() => AppConfig.fromEnv({ ...base, DATE_YEARS_AHEAD: bad })).toThrow(
        /DATE_YEARS_AHEAD/,
      );
    }
  });

  it('reads the idle minutes of the timer (0 turns auto-pause off)', () => {
    expect(AppConfig.fromEnv(base).timerIdleMinutes).toBe(10);
    expect(AppConfig.fromEnv({ ...base, TIMER_IDLE_MINUTES: '0' }).timerIdleMinutes).toBe(0);
    expect(() => AppConfig.fromEnv({ ...base, TIMER_IDLE_MINUTES: '500' })).toThrow(
      /TIMER_IDLE_MINUTES/,
    );
  });

  it('reads the most runs one Team page assignment takes, within its bounds', () => {
    expect(AppConfig.fromEnv(base).teamAssignMaxRuns).toBe(200);
    expect(AppConfig.fromEnv({ ...base, TEAM_ASSIGN_MAX_RUNS: '2' }).teamAssignMaxRuns).toBe(2);
    for (const value of ['0', '501']) {
      expect(() => AppConfig.fromEnv({ ...base, TEAM_ASSIGN_MAX_RUNS: value })).toThrow(
        'TEAM_ASSIGN_MAX_RUNS',
      );
    }
  });

  it('reports every invalid variable in one error', () => {
    let message = '';
    try {
      AppConfig.fromEnv({ API_PORT: '99999', REPORT_TIMEZONE: 'Mars/Base' });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/^Invalid configuration/);
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('API_PORT');
    expect(message).toContain('Unknown IANA time zone');
  });
});
