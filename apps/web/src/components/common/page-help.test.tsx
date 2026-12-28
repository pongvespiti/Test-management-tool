/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import { HELP, HELP_KEYS } from './page-help-content';

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return sourceFiles(full);
    return full.endsWith('.tsx') && !full.endsWith('.test.tsx') ? [full] : [];
  });
}

describe('page help content', () => {
  it('has English and Thai text for every page', () => {
    for (const key of HELP_KEYS) {
      for (const locale of ['en', 'th'] as const) {
        const text = HELP[key][locale];
        expect([key, locale, text.about.length > 0]).toEqual([key, locale, true]);
        expect(text.steps.length).toBeGreaterThanOrEqual(2);
      }
      expect(HELP[key].th.note === undefined).toBe(HELP[key].en.note === undefined);
    }
  });

  it('is used by a page: every key is passed to a PageHeader', () => {
    const src = sourceFiles(path.join(__dirname, '../..'))
      .map((f) => fs.readFileSync(f, 'utf8'))
      .join('\n');
    expect(HELP_KEYS.filter((k) => !src.includes(`help="${k}"`))).toEqual([]);
  });

  it('explains the new Run page layout in both languages', () => {
    const parts = {
      en: [
        /divider/i,
        /remembered/i,
        /flat list/i,
        /More row/,
        /enlarge/i,
        /five tabs/i,
        /uploaded/i,
        /dot/i,
      ],
      th: [
        /ลาก/,
        /จำความกว้าง/,
        /รายการเรียบ/,
        /เพิ่มเติม/,
        /ขยาย/,
        /5 แท็บ/,
        /อัปโหลด/,
        /จุดสีเหลือง/,
        /ความคิดเห็น/,
      ],
    } as const;
    for (const locale of ['en', 'th'] as const) {
      const text = HELP.run[locale].steps.join('\n');
      for (const re of parts[locale])
        expect([locale, String(re), re.test(text)]).toEqual([locale, String(re), true]);
    }
    expect(HELP.run.en.note).toMatch(/GUI test/);
    expect(HELP.run.th.note).toMatch(/GUI test/);
  });
  it('says who still sees the sender of a request from another project', () => {
    expect(HELP['catalog-approvals'].en.note).toMatch(
      /leads, managers and admins also see who sent it/i,
    );
    expect(HELP['catalog-approvals'].th.note).toMatch(
      /หัวหน้าทีม ผู้จัดการ และผู้ดูแลระบบยังเห็นชื่อผู้ส่ง/,
    );
  });
});
