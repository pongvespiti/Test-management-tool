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
});
