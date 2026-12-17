/**
 * Reads a case text (precondition, procedure, expected result, case note) into what the Test run
 * page draws: plain text, clickable http(s) links and check lists (lines that start with "- ").
 * Nothing is turned into HTML: the parts are plain strings the component renders as React nodes.
 */
export type TextPart =
  { kind: 'text'; text: string } | { kind: 'link'; text: string; href: string };

export type CaseTextBlock =
  { kind: 'paragraph'; parts: TextPart[] } | { kind: 'checklist'; items: TextPart[][] };

const URL_LIKE = /https?:\/\/[^\s<>"'`]+/gi;
/** A check-list line: a dash, then white space, then the item (so "-5 °C" stays plain text). */
const LIST_LINE = /^\s*-\s+(\S.*)$/;
const CLOSERS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };

/** Cuts the punctuation that ends a sentence (and an unmatched closing bracket) off a URL. */
function trimUrl(raw: string): string {
  let url = raw;
  for (;;) {
    const last = url.slice(-1);
    const opener = CLOSERS[last];
    const unmatched =
      opener !== undefined && url.split(last).length - 1 > url.split(opener).length - 1;
    if (/[.,;:!?]/.test(last) || unmatched) url = url.slice(0, -1);
    else return url;
  }
}

function isWebUrl(candidate: string): boolean {
  try {
    const { protocol } = new URL(candidate);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/** Splits one text into plain parts and http(s) links, in the order written. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  const pushText = (end: number) => {
    if (end > from) parts.push({ kind: 'text', text: text.slice(from, end) });
  };
  for (const m of text.matchAll(URL_LIKE)) {
    const url = trimUrl(m[0]);
    if (!isWebUrl(url)) continue;
    pushText(m.index);
    parts.push({ kind: 'link', text: url, href: url });
    from = m.index + url.length;
  }
  pushText(text.length);
  return parts;
}

/** Paragraphs (line breaks kept) and check lists of a case text. */
export function parseCaseText(value: string): CaseTextBlock[] {
  const blocks: CaseTextBlock[] = [];
  let lines: string[] = [];
  let items: TextPart[][] = [];
  const flushText = () => {
    if (lines.length === 0) return;
    const text = lines.join('\n');
    if (text.trim() !== '') blocks.push({ kind: 'paragraph', parts: splitLinks(text) });
    lines = [];
  };
  const flushList = () => {
    if (items.length === 0) return;
    blocks.push({ kind: 'checklist', items });
    items = [];
  };
  for (const line of value.split(/\r?\n/)) {
    const item = LIST_LINE.exec(line);
    if (item) {
      flushText();
      items.push(splitLinks(item[1]!));
    } else {
      flushList();
      lines.push(line);
    }
  }
  flushText();
  flushList();
  return blocks;
}
