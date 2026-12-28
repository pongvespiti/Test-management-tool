/** The words of the server features; what is said is decided by the rules of `@tmt/shared`. */
import {
  isServerStartLive,
  type ServerCell,
  type ServerContext,
  type ServerDiffer,
  type ServerLater,
  type ServerMixedClasses,
  type ServerPart,
  type ServerRest,
  type ServerShortText,
  type ServerStarts,
  type ServerSummary,
  type ServerVersionPart,
} from '@tmt/shared';
import { pluralize } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';

export const serverOffText = (t: TFunction) => t('Off|server');
export const notRecordedText = (t: TFunction) => t('Not recorded|catalog');

/** Thai says "some classes" or "some markets" where English has "some". */
const byDiffer = (differ: ServerDiffer, classes: string, markets: string) =>
  differ === 'classes' ? classes : markets;

/** "from 1.1.7, some 1.1.8", in the middle of a sentence. */
function fromText(starts: ServerStarts, t: TFunction): string {
  switch (starts.kind) {
    case 'one':
      return t('from {version}|server', { version: starts.version.name });
    case 'two':
      return t(
        byDiffer(
          starts.differ,
          'from {first}, some {second}|classes',
          'from {first}, some {second}|markets',
        ),
        { first: starts.first.name, second: starts.second.name },
      );
    case 'range':
      return t('from {first} to {last}|server', {
        first: starts.first.name,
        last: starts.last.name,
      });
    case 'some':
      return t(
        byDiffer(starts.differ, 'some from {version}|classes', 'some from {version}|markets'),
        { version: starts.version.name },
      );
  }
}

/** "in 1.1.8, some 1.1.9": nothing of it is live yet. */
function inText(starts: ServerStarts, t: TFunction): string {
  switch (starts.kind) {
    case 'one':
      return t('in {version}|server', { version: starts.version.name });
    case 'two':
      return t(
        byDiffer(
          starts.differ,
          'in {first}, some {second}|classes',
          'in {first}, some {second}|markets',
        ),
        { first: starts.first.name, second: starts.second.name },
      );
    case 'range':
      return t('in {first} to {last}|server', {
        first: starts.first.name,
        last: starts.last.name,
      });
    // Some of it is on in every version, so it is live.
    case 'some':
      return fromText(starts, t);
  }
}

const versionText = (part: ServerVersionPart, t: TFunction): string => {
  if (part.kind === 'at') return t('in {version}|server', { version: part.version.name });
  return part.live ? fromText(part.starts, t) : inText(part.starts, t);
};

/** The whole model is on: "From 1.1.7", "Will be on in 1.1.8", "On, some from 1.1.8". */
function onText(part: ServerVersionPart | null, t: TFunction): string {
  if (!part) return t('On|server');
  if (part.kind === 'at') return t('On in {version}|server', { version: part.version.name });
  const { starts, live } = part;
  if (starts.kind === 'some') return t('On, {start}|server', { start: fromText(starts, t) });
  if (!live) return t('Will be on {start}|server', { start: inText(starts, t) });
  if (starts.kind === 'range')
    return t('From {first} to {last}|server', {
      first: starts.first.name,
      last: starts.last.name,
    });
  if (starts.kind === 'one') return t('From {version}|server', { version: starts.version.name });
  return t(
    byDiffer(
      starts.differ,
      'From {first}, some {second}|classes',
      'From {first}, some {second}|markets',
    ),
    { first: starts.first.name, second: starts.second.name },
  );
}

/** "2 of 4 classes" or "TH only" with its version part; a mix with every version needs a comma. */
const partText = (state: string, part: ServerVersionPart | null, comma: boolean, t: TFunction) => {
  if (!part) return state;
  const values = { state, start: versionText(part, t) };
  return comma || (part.kind === 'starts' && part.starts.kind === 'some')
    ? t('{state}, {start}|server', values)
    : t('{state} {start}|server', values);
};

/** "Off, on from 1.1.8 for 1 of 2 classes": nobody switched it off, it starts later. */
function offText(later: ServerLater | null, t: TFunction): string {
  if (!later) return serverOffText(t);
  const start = fromText(later.starts, t);
  const { part } = later;
  if (part.kind === 'classes')
    return t('Off, on {start} for {n} of {total} classes|server', {
      start,
      n: part.count,
      total: part.total,
    });
  return part.kind === 'markets'
    ? t('Off, on {start} in {markets}|server', { start, markets: part.markets.join(', ') })
    : t('Off, on {start}|server', { start });
}

const offPartText = (part: ServerPart, t: TFunction): string => {
  if (part.kind === 'classes')
    return t('Off for {n} of {total} classes|server', { n: part.count, total: part.total });
  return part.kind === 'markets'
    ? t('Off in {markets}|server', { markets: part.markets.join(', ') })
    : serverOffText(t);
};

const laterPartText = ({ starts, part }: ServerLater, t: TFunction): string => {
  const start = fromText(starts, t);
  if (part.kind === 'classes')
    return t('on {start} for {n} of {total} classes|server', {
      start,
      n: part.count,
      total: part.total,
    });
  return part.kind === 'markets'
    ? t('on {start} in {markets}|server', { start, markets: part.markets.join(', ') })
    : t('on {start}|server', { start });
};

/** The whole model in words, as its pill shows it. Not recorded says what part of it is known. */
export function serverSummaryText({ state }: ServerSummary, t: TFunction): string {
  switch (state.kind) {
    case 'no_classes':
      return t('No classes yet');
    case 'on':
      return onText(state.version, t);
    case 'some_classes':
      return partText(
        t('{n} of {total} classes|server', { n: state.on, total: state.total }),
        state.version,
        false,
        t,
      );
    case 'some_markets':
      return partText(
        state.only
          ? t('{markets} only|server', { markets: state.only.join(', ') })
          : t('Some markets|server'),
        state.version,
        true,
        t,
      );
    case 'off':
      return offText(state.later, t);
    case 'not_recorded':
      return [
        notRecordedText(t),
        ...(state.off ? [offPartText(state.off, t)] : []),
        ...(state.later ? [laterPartText(state.later, t)] : []),
      ].join(t(', |server'));
  }
}

/** The same without the version part, beside a version that is named already: "On", "TH only". */
export function serverStateText(summary: ServerSummary, t: TFunction): string {
  const { state } = summary;
  return serverSummaryText(
    { ...summary, state: 'version' in state ? { ...state, version: null } : state },
    t,
  );
}

/** One class (in one market): "Will be on in 1.1.8". */
export function serverCellText(
  cell: ServerCell,
  { released, at }: ServerContext,
  t: TFunction,
): string {
  const { state, version } = cell;
  if (state === 'not_recorded') return notRecordedText(t);
  if (state === 'off') return serverOffText(t);
  if (at.kind === 'version' && state === 'on')
    return t('On in {version}|server', { version: at.version.name });
  if (!version) return t('On|server');
  const starts: ServerStarts = { kind: 'one', version };
  if (state === 'later') return t('Off, on {start}|server', { start: fromText(starts, t) });
  return onText({ kind: 'starts', starts, live: isServerStartLive(version, released) }, t);
}

type Counts = Pick<Extract<ServerRest, { kind: 'classes' }>, 'off' | 'notRecorded' | 'later'>;

/** "2 classes Off, 1 not recorded": the word "classes" once is enough. */
function countTexts({ off, notRecorded, later }: Counts, named: boolean, t: TFunction): string[] {
  let first = !named;
  const classes = (n: number): string => {
    const text = first ? pluralize(n, 'class', 'classes') : String(n);
    first = false;
    return text;
  };
  return [
    ...(off > 0 ? [t('{classes} Off|server', { classes: classes(off) })] : []),
    ...(notRecorded > 0
      ? [t('{classes} not recorded|server', { classes: classes(notRecorded) })]
      : []),
    ...(later
      ? [
          t('{classes} on {start}|server', {
            classes: classes(later.count),
            start: fromText(later.starts, t),
          }),
        ]
      : []),
  ];
}

function marketRestText(rest: Extract<ServerRest, { kind: 'market' }>, t: TFunction): string {
  const { on, off, notRecorded, later, total } = rest;
  const comma = t(', |server');
  if (on > 0)
    return [
      t('on for {n} of {total} classes|server', { n: on, total }),
      ...countTexts(rest, true, t),
    ].join(comma);
  if (off === total) return serverOffText(t);
  if (notRecorded === total) return notRecordedText(t);
  if (later?.count === total)
    return t('Off, on {start}|server', { start: fromText(later.starts, t) });
  return countTexts(rest, false, t).join(comma);
}

/** What the short text leaves out, a line each: "2 classes Off, 1 not recorded", "TW: Off". */
export const serverRestTexts = ({ rest }: Pick<ServerSummary, 'rest'>, t: TFunction): string[] =>
  rest.map((r) =>
    r.kind === 'classes'
      ? countTexts(r, false, t).join(t(', |server'))
      : t('{market}: {value}|server', { market: r.market, value: marketRestText(r, t) }),
  );

/** The hidden text of a pill: the colour alone must not say that a version is not out yet. */
export const notReleasedText = (versions: readonly { name: string }[], t: TFunction): string =>
  versions
    .map(({ name }) => t('{version} is not released yet|server', { version: name }))
    .join(t(', |server'));

/** What is stored, without judging it by today: "On from 1.1.8", "On in every version", "Off". */
export function storedValueText(
  value: { enabled: boolean; version: { name: string } | null } | null,
  t: TFunction,
): string {
  if (!value) return notRecordedText(t);
  if (!value.enabled) return serverOffText(t);
  return value.version
    ? t('On from {version}|server', { version: value.version.name })
    : t('On in every version|server');
}

/** "in 1.1.8": beside a heading that says what is on. */
export const atVersionText = (version: { name: string }, t: TFunction): string =>
  t('in {version}|server', { version: version.name });

/** The short text of a matrix cell: "1.1.7, 1.1.8", "2/4", "TH", "Off until 1.1.8". */
export function serverShortLabel(short: ServerShortText, t: TFunction): string {
  switch (short.kind) {
    case 'no_classes':
      return t('No classes yet');
    case 'on':
      return t('On|server');
    case 'some_markets':
      return t('Some markets|server');
    case 'off':
      return serverOffText(t);
    case 'not_recorded':
      return notRecordedText(t);
    case 'versions':
      return short.versions.map((v) => v.name).join(', ');
    case 'range':
      return t('{first} to {last}|server', { first: short.first.name, last: short.last.name });
    case 'on_some':
      return t('On, {version}|server', { version: short.version.name });
    case 'classes':
      return `${short.on}/${short.total}`;
    case 'markets':
      return short.markets.join(', ');
    case 'market_count':
      return t('{n} markets|server', { n: short.count });
    case 'off_until':
      return t('Off until {version}|server', { version: short.version.name });
  }
}

/** "Classes 35, 50: TH: Off; TW: Not recorded". */
const mixedText = (
  { classes, cells }: ServerMixedClasses,
  context: ServerContext,
  t: TFunction,
): string => {
  const values = {
    sizes: classes.map((c) => c.size).join(', '),
    values: cells
      .map(({ market, cell }) =>
        t('{market}: {value}|server', { market, value: serverCellText(cell, context, t) }),
      )
      .join('; '),
  };
  return classes.length === 1
    ? t('Class {sizes}: {values}|server', values)
    : t('Classes {sizes}: {values}|server', values);
};

/** Everything a matrix cell has to say: the state, what its short text leaves out, the markets. */
export const serverFullText = (
  { summary, mixed }: { summary: ServerSummary; mixed: readonly ServerMixedClasses[] },
  { context, byMarket }: { context: ServerContext; byMarket: boolean },
  t: TFunction,
): string =>
  [
    serverSummaryText(summary, t),
    ...serverRestTexts(summary, t),
    ...mixed.map((m) => mixedText(m, context, t)),
    byMarket &&
      summary.markets.length > 0 &&
      t('Only the values for {markets}|server', { markets: summary.markets.join(', ') }),
    notReleasedText(summary.notLive, t),
  ]
    .filter(Boolean)
    .join('. ');
