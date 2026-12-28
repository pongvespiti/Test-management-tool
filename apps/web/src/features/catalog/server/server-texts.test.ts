import { describe, expect, it } from '@jest/globals';
import {
  serverContext,
  serverSummary,
  type ServerModel,
  type ServerValue,
  type ServerVersion,
} from '@tmt/shared';
import { setCurrentLocale } from '@/lib/i18n/current';
import { translate } from '@/lib/i18n';
import { notReleasedText, serverRestTexts, serverSummaryText } from './server-texts';

const version = (id: number, name: string, releasedOn: string | null = null): ServerVersion => ({
  id,
  name,
  targetOn: '2027-01-20',
  releasedOn,
  retired: false,
});
const V6 = version(6, '1.1.6');
const V7 = version(7, '1.1.7', '2026-12-01');
const V8 = version(8, '1.1.8');
const V9 = version(9, '1.1.9');
const VERSIONS = [V6, V7, V8, V9];

type Spec = ServerVersion | 'every' | 'off';
const value = (classId: number, spec: Spec, market = ''): ServerValue => ({
  classId,
  featureId: 1,
  market,
  enabled: spec !== 'off',
  version: typeof spec === 'string' ? null : spec,
});
const model = (count: number, markets = ['TH', 'TW']): ServerModel => ({
  markets,
  classes: Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    size: 25 + i,
    code: `ACU${25 + i}X`,
    retiredAt: null,
  })),
});

function said(
  values: ServerValue[],
  { classes = 4, at, markets }: { classes?: number; at?: number; markets?: string[] } = {},
) {
  const summary = serverSummary(model(classes, markets), 1, values, serverContext(VERSIONS, at));
  const words = (locale: 'en' | 'th') => {
    setCurrentLocale(locale);
    const t = (text: string, values?: Parameters<typeof translate>[2]) =>
      translate(locale, text, values);
    const out = [serverSummaryText(summary, t), ...serverRestTexts(summary, t)];
    setCurrentLocale('en');
    return out;
  };
  return { en: words('en'), th: words('th'), summary };
}
const all = (spec: Spec, n = 4, market = '') =>
  Array.from({ length: n }, (_, i) => value(i + 1, spec, market));

describe('words of the server features', () => {
  it('says since when all of it is on, or in which version it will be', () => {
    const rows: [ServerValue[], string, string][] = [
      [all('every'), 'On', 'เปิด'],
      [all(V7), 'From 1.1.7', 'เปิดตั้งแต่ 1.1.7'],
      // Never released, but 1.1.7 is.
      [all(V6), 'From 1.1.6', 'เปิดตั้งแต่ 1.1.6'],
      [all(V8), 'Will be on in 1.1.8', 'จะเปิดใน 1.1.8'],
      [
        [...all(V8, 3), value(4, V9)],
        'Will be on in 1.1.8, some 1.1.9',
        'จะเปิดใน 1.1.8 บางคลาส 1.1.9',
      ],
      [
        [...all(V8), ...all(V9, 4, 'TW')],
        'Will be on in 1.1.8, some 1.1.9',
        'จะเปิดใน 1.1.8 บางตลาด 1.1.9',
      ],
      [
        [value(1, V6), value(2, V7), ...all(V8).slice(2)],
        'From 1.1.6 to 1.1.8',
        'เริ่มเปิดระหว่าง 1.1.6 ถึง 1.1.8',
      ],
      [[...all('every', 3), value(4, V8)], 'On, some from 1.1.8', 'เปิด บางคลาสตั้งแต่ 1.1.8'],
      [all('off'), 'Off', 'ปิด'],
      [[], 'Not recorded', 'ยังไม่มีข้อมูล'],
    ];
    for (const [values, en, th] of rows) {
      expect(said(values).en).toEqual([en]);
      expect(said(values).th).toEqual([th]);
    }
  });

  it('says for how many classes it is on, and what the others are', () => {
    expect(said([...all(V8, 2), value(3, 'off')])).toMatchObject({
      en: ['2 of 4 classes in 1.1.8', '1 class Off, 1 not recorded'],
      th: ['บางคลาส 2 จาก 4 ใน 1.1.8', 'ปิด 1 คลาส ยังไม่มีข้อมูล 1'],
    });
    expect(said([...all(V7, 6), value(7, V8)], { classes: 8 })).toMatchObject({
      en: ['7 of 8 classes from 1.1.7, some 1.1.8', '1 class not recorded'],
      th: ['บางคลาส 7 จาก 8 ตั้งแต่ 1.1.7 บางคลาส 1.1.8', 'ยังไม่มีข้อมูล 1 คลาส'],
    });
    expect(said(all('every', 2)).en[0]).toBe('2 of 4 classes');
  });

  it('says "only" when it is true, and what the other market has', () => {
    expect(said([...all(V8), ...all('off', 4, 'TW')])).toMatchObject({
      en: ['TH only, in 1.1.8', 'TW: Off'],
      th: ['เฉพาะ TH ใน 1.1.8', 'TW: ปิด'],
    });
    expect(said(all('every', 4, 'TH'))).toMatchObject({
      en: ['TH only', 'TW: Not recorded'],
      th: ['เฉพาะ TH', 'TW: ยังไม่มีข้อมูล'],
    });
    expect(said([...all(V7, 2, 'TH'), value(1, V7, 'TW')], { classes: 2 })).toMatchObject({
      en: ['Some markets, from 1.1.7', 'TW: on for 1 of 2 classes, 1 not recorded'],
      th: ['บางตลาด ตั้งแต่ 1.1.7', 'TW: เปิด 1 จาก 2 คลาส ยังไม่มีข้อมูล 1'],
    });
  });

  it('never leaves a mix of Off and nothing at Not recorded alone', () => {
    expect(said([value(1, 'off')])).toMatchObject({
      en: ['Not recorded, Off for 1 of 4 classes'],
      th: ['ยังไม่มีข้อมูล ปิด 1 จาก 4 คลาส'],
    });
    expect(said(all('off', 4, 'TW')).en).toEqual(['Not recorded, Off in TW']);
    expect(said([value(1, V8)], { at: 7 }).en).toEqual([
      'Not recorded, on from 1.1.8 for 1 of 4 classes',
    ]);
  });

  it('tells a later start from an Off that somebody chose, at a chosen version', () => {
    expect(said(all(V7), { at: 8 })).toMatchObject({ en: ['On in 1.1.8'], th: ['เปิดใน 1.1.8'] });
    expect(said(all(V8), { at: 7 })).toMatchObject({
      en: ['Off, on from 1.1.8'],
      th: ['ปิด จะเปิดตั้งแต่ 1.1.8'],
    });
    expect(said([value(1, 'off'), value(2, V8)], { classes: 2, at: 7 })).toMatchObject({
      en: ['Off, on from 1.1.8 for 1 of 2 classes'],
      th: ['ปิด จะเปิดตั้งแต่ 1.1.8 1 จาก 2 คลาส'],
    });
    expect(said([...all('off'), ...all(V8, 4, 'TW')], { at: 7 }).en).toEqual([
      'Off, on from 1.1.8 in TW',
    ]);
  });

  it('names the versions that are not released, for the hidden text', () => {
    const { summary } = said([...all(V8, 3), value(4, V9)]);
    const t = (text: string, values?: Parameters<typeof translate>[2]) =>
      translate('en', text, values);
    expect(notReleasedText(summary.notLive, t)).toBe(
      '1.1.8 is not released yet, 1.1.9 is not released yet',
    );
  });
});
