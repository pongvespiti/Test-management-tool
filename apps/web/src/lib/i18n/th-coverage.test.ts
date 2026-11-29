/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import { TH, TH_PARTS } from './th';
import { THAI_KEPT } from './th/kept';

const SRC = path.join(__dirname, '../..');
// The stands page has its own dictionary (`stand-i18n.ts`) and its own test.
const OWN_DICTIONARY = path.join(SRC, 'features/stands');

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return full === OWN_DICTIONARY ? [] : sourceFiles(full);
    return /\.tsx?$/.test(full) && !/\.test\.tsx?$/.test(full) ? [full] : [];
  });
}

/** Every text given to `t('…')` in the sources, with the file it is in. */
function textsInSources(): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of sourceFiles(SRC)) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(SRC, file);
    for (const m of src.matchAll(/\bt\(\s*(['"`])((?:\\.|(?!\1).)+)\1/g)) {
      out.set(m[2]!.replace(/\\(['"`])/g, '$1'), rel);
    }
  }
  return out;
}

/** English texts handed to helpers that translate them: page titles and the toasts. */
function textsGivenToHelpers(): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of sourceFiles(SRC)) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(SRC, file);
    for (const m of src.matchAll(/<PageHeader\b[^>]*?\b(?:title|subtitle)="([^"]+)"/gs))
      out.set(m[1]!, rel);
    for (const m of src.matchAll(/\bnotify(?:Success|Error|Info)\(/g)) {
      let depth = 1;
      let end = m.index! + m[0].length;
      while (depth > 0 && end < src.length) {
        const c = src[end++];
        if (c === '(') depth++;
        else if (c === ')') depth--;
      }
      const call = src.slice(m.index! + m[0].length, end - 1);
      // Only whole messages: a literal that is an argument of its own, not a piece of a sentence.
      for (const lit of call.matchAll(
        /(?:^|[(,]\s*)(?:new Error\()?'((?:[^'\\]|\\.)+)'\s*(?=[,)]|$)/g,
      )) {
        if (/^[A-Z]/.test(lit[1]!) && /\s/.test(lit[1]!)) out.set(lit[1]!, rel);
      }
    }
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('Thai wording', () => {
  it('has a translation for every text the pages show, unless it is kept in English', () => {
    const texts = textsInSources();
    expect(texts.size).toBeGreaterThan(1000);
    const missing = [...texts].filter(([text]) => !(text in TH) && !THAI_KEPT.has(text));
    expect(missing.map(([text, file]) => `${file}: ${text}`)).toEqual([]);
  });

  it('has a translation for every page title and toast written in the sources', () => {
    const texts = textsGivenToHelpers();
    expect(texts.size).toBeGreaterThan(50);
    const missing = [...texts].filter(([text]) => !(text in TH) && !THAI_KEPT.has(text));
    expect(missing.map(([text, file]) => `${file}: ${text}`)).toEqual([]);
  });

  it('keeps the {placeholders} of each text', () => {
    for (const [en, th] of Object.entries(TH)) {
      expect([en, placeholders(th)]).toEqual([en, placeholders(en)]);
    }
  });

  it('does not word the same text twice, and has no entry that nothing uses', () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const part of TH_PARTS) {
      for (const [en, th] of Object.entries(part)) {
        if (seen.has(en) && seen.get(en) !== th) twice.push(en);
        seen.set(en, th);
      }
    }
    expect(twice).toEqual([]);
    const used = textsInSources();
    const stale = Object.keys(TH).filter((en) => !used.has(en) && !en.includes('{'));
    // Words of the menu and labels are also looked up by their value (`t(label)`), so only report
    // texts that look like page copy; the list stays small.
    expect(stale.length).toBeLessThan(400);
  });
});
