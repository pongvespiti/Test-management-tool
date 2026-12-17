import { describe, expect, it } from '@jest/globals';
import { parseCaseText, splitLinks } from './case-text';

describe('splitLinks', () => {
  it('turns http and https addresses into links and keeps the rest as text', () => {
    expect(splitLinks('See https://example.test/spec?a=1 and http://example.test now')).toEqual([
      { kind: 'text', text: 'See ' },
      {
        kind: 'link',
        text: 'https://example.test/spec?a=1',
        href: 'https://example.test/spec?a=1',
      },
      { kind: 'text', text: ' and ' },
      { kind: 'link', text: 'http://example.test', href: 'http://example.test' },
      { kind: 'text', text: ' now' },
    ]);
  });

  it('leaves the sentence punctuation and an unmatched bracket out of the link', () => {
    expect(splitLinks('(see https://example.test/a).')).toEqual([
      { kind: 'text', text: '(see ' },
      { kind: 'link', text: 'https://example.test/a', href: 'https://example.test/a' },
      { kind: 'text', text: ').' },
    ]);
    expect(splitLinks('https://example.test/wiki/Foo_(bar), ok')[0]).toEqual({
      kind: 'link',
      text: 'https://example.test/wiki/Foo_(bar)',
      href: 'https://example.test/wiki/Foo_(bar)',
    });
  });

  it('does not link other schemes or bare words, and never produces markup', () => {
    expect(splitLinks('javascript:alert(1) ftp://example.test file:///etc/passwd')).toEqual([
      { kind: 'text', text: 'javascript:alert(1) ftp://example.test file:///etc/passwd' },
    ]);
    const xss = '<img src=x onerror=alert(1)> https://example.test/"><script>x</script>';
    const parts = splitLinks(xss);
    expect(parts.map((p) => p.text).join('')).toContain('<img src=x onerror=alert(1)>');
    expect(parts.filter((p) => p.kind === 'link')).toEqual([
      { kind: 'link', text: 'https://example.test/', href: 'https://example.test/' },
    ]);
  });

  it('returns nothing for an empty text', () => {
    expect(splitLinks('')).toEqual([]);
  });
});

describe('parseCaseText', () => {
  it('keeps plain lines together as one paragraph', () => {
    expect(parseCaseText('First\nSecond')).toEqual([
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'First\nSecond' }] },
    ]);
  });

  it('reads lines that start with "- " as a check list between paragraphs', () => {
    const blocks = parseCaseText('Check:\n- door closed\n  - lamp on https://example.test/x\nDone');
    expect(blocks.map((b) => b.kind)).toEqual(['paragraph', 'checklist', 'paragraph']);
    const list = blocks[1]!;
    expect(list.kind === 'checklist' && list.items).toHaveLength(2);
    expect(list.kind === 'checklist' && list.items[1]!.some((p) => p.kind === 'link')).toBe(true);
  });

  it('does not treat a minus sign in front of a number as a list item', () => {
    expect(parseCaseText('-5 °C to 40 °C')).toEqual([
      { kind: 'paragraph', parts: [{ kind: 'text', text: '-5 °C to 40 °C' }] },
    ]);
  });

  it('copes with Windows line breaks and blank text', () => {
    expect(parseCaseText('- a\r\n- b')).toEqual([
      {
        kind: 'checklist',
        items: [[{ kind: 'text', text: 'a' }], [{ kind: 'text', text: 'b' }]],
      },
    ]);
    expect(parseCaseText('  \n ')).toEqual([]);
  });
});
