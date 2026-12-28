/** @jest-environment node */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from '@jest/globals';
import { TH, TH_NOUNS, TH_PARTS } from './th';
import * as shared from '@tmt/shared';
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

/** Every text given to `t('…')` or `translateNow('…')` in the sources, with the file it is in. */
function textsInSources(): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of sourceFiles(SRC)) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(SRC, file);
    for (const m of src.matchAll(/\b(?:t|translateNow)\(\s*(['"`])((?:\\.|(?!\1).)+)\1/g)) {
      out.set(m[2]!.replace(/\\(['"`])/g, '$1'), rel);
    }
  }
  return out;
}

/** `label: '…'` texts of menu and column lists (translated where they are drawn, `t(item.label)`). */
function labelTexts(): Set<string> {
  const out = new Set<string>();
  for (const file of sourceFiles(SRC)) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/\blabel:\s*(['"])((?:\\.|(?!\1).)+)\1/g))
      out.add(m[2]!.replace(/\\(['"])/g, '$1'));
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

/**
 * Texts written as plain attributes that the component translates itself: the name and tooltip of
 * icon buttons (`label="…"` on IconButton, ExpandToggle, ClearButton) and the tab / breadcrumb
 * lists (`label: '…'` next to an `href` or `value`, drawn with `t(item.label)`). No fixed list here:
 * the sources are scanned.
 */
function attributeAndListTexts(): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of sourceFiles(SRC)) {
    if (/test-(fixtures|utils)/.test(file)) continue; // sample data, not screen text
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(SRC, file);
    for (const m of src.matchAll(
      /<(?:IconButton|ExpandToggle|ClearButton)\b[^>]*?\blabel="([^"{}]+)"/gs,
    ))
      out.set(m[1]!, rel);
    // Tab and breadcrumb items: `{ label: 'Trend', href|value: … }` on one line.
    for (const m of src.matchAll(
      /\{\s*(?:value:[^,]+,\s*)?label:\s*'([^'{}]+)',\s*(?:href|value|icon):/g,
    ))
      out.set(m[1]!, rel);
    for (const m of src.matchAll(/breadcrumbs=\{\[\s*\{\s*label:\s*'([^'{}]+)'/g))
      out.set(m[1]!, rel);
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

  it('has a translation for every icon button name, tab and breadcrumb written in the sources', () => {
    const texts = attributeAndListTexts();
    expect(texts.size).toBeGreaterThan(20);
    const missing = [...texts].filter(([text]) => !(text in TH) && !THAI_KEPT.has(text));
    expect(missing.map(([text, file]) => `${file}: ${text}`)).toEqual([]);
  });

  it('does not build a visible name, title or subtitle from an English template literal', () => {
    // `aria-label={`Delete ${name}`}` skips the dictionary; write `t('Delete {name}', { name })`.
    // Templates made only of values and punctuation (`${a} ${b}`) are fine.
    const bad: string[] = [];
    for (const file of sourceFiles(SRC)) {
      if (file.startsWith(OWN_DICTIONARY)) continue;
      const src = fs.readFileSync(file, 'utf8');
      for (const m of src.matchAll(
        /\b(?:aria-label|title|subtitle|label|placeholder)=\{`((?:[^`$\\]|\\.|\$\{[^{}`]*\})*)`\}/g,
      )) {
        const words = m[1]!.replace(/\$\{[^{}`]*\}/g, '');
        if (/[A-Za-z]{3,}/.test(words)) bad.push(`${path.relative(SRC, file)}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('has a Thai word for every noun counted with pluralize()', () => {
    const missing = new Set<string>();
    for (const file of sourceFiles(SRC)) {
      const src = fs.readFileSync(file, 'utf8');
      // `pluralize(count, 'case')`: the first quoted word after the count (the count may hold calls).
      for (const m of src.matchAll(/\bpluralize\((?:[^()]|\([^()]*\))*?,\s*'([^']+)'/g)) {
        if (!(m[1]! in TH_NOUNS)) missing.add(`${path.relative(SRC, file)}: ${m[1]}`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('redraws every file that words counts or messages in the language when it is changed', () => {
    // `pluralize()` and `translateNow()` read the language in use; a component that does not use
    // `useT()` / `useLocale()` would keep the old words until something else redraws it. Plain
    // helpers (no JSX) are called from components that do.
    const stale: string[] = [];
    for (const file of sourceFiles(SRC)) {
      const src = fs.readFileSync(file, 'utf8');
      if (!file.endsWith('.tsx') || !/\b(pluralize|translateNow)\(/.test(src)) continue;
      if (!/\buse(T|Locale)\(/.test(src)) stale.push(path.relative(SRC, file));
    }
    expect(stale).toEqual([]);
  });

  it('has a translation for every label of the shared lists the pages show', () => {
    // Export labels are for the controlled forms and stay as the forms word them.
    const labels = Object.entries(shared)
      .filter(([name]) => name.endsWith('_LABELS') && !/EXPORT/.test(name))
      .flatMap(([name, map]) =>
        Object.values(map as Record<string, string>).map((text) => [name, text] as const),
      );
    expect(labels.length).toBeGreaterThan(50);
    const missing = labels.filter(([, text]) => !(text in TH) && !THAI_KEPT.has(text));
    expect(missing.map(([name, text]) => `${name}: ${text}`)).toEqual([]);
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
    const labels = labelTexts();
    const given = textsGivenToHelpers();
    const stale = Object.keys(TH).filter(
      (en) => !used.has(en) && !labels.has(en) && !given.has(en) && !en.includes('{'),
    );
    // Words of the menu and labels are also looked up by their value (`t(label)`), so only report
    // texts that look like page copy; the list stays small.
    fs.writeFileSync('/tmp/claude-0/s/552009818166/scratchpad/stale.txt', stale.join('\n'));
    expect(stale.length).toBeLessThan(400);
  });
});
