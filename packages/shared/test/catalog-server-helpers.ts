/** A small model with server values, and the English words of the contract for a summary. */
import type { ServerPart, ServerStarts, ServerSummary, ServerValue, ServerVersion } from '../src';

export const FEATURE = 3;

export const version = (
  id: number,
  name: string,
  releasedOn: string | null = null,
  retired = false,
): ServerVersion => ({ id, name, targetOn: '2027-01-20', releasedOn, retired });

const PAST = '2026-12-01';
export const V116 = version(6, '1.1.6');
export const V117 = version(7, '1.1.7', PAST);
export const V118 = version(8, '1.1.8');
export const V119 = version(9, '1.1.9');
export const V1110 = version(10, '1.1.10');
/** 1.1.6 was never released; 1.1.7 is out. */
export const VERSIONS = [V1110, V118, V116, V119, V117];

export const model = (markets: string[], sizes: number[], retired: number[] = []) => ({
  markets,
  classes: [...sizes, ...retired].map((size) => ({
    id: size,
    size,
    code: `ACU${size}X`,
    retiredAt: retired.includes(size) ? '2026-12-01T00:00:00.000Z' : null,
  })),
});

type Wanted = 'off' | 'every' | ServerVersion;

/** `values({ 25: V118, '25 TW': 'off' })`: class 25 for all markets, and its exception for TW. */
export const values = (wanted: Record<string, Wanted>, featureId = FEATURE): ServerValue[] =>
  Object.entries(wanted).map(([key, value]) => {
    const [size, market = ''] = key.split(' ');
    return {
      classId: Number(size),
      featureId,
      market,
      enabled: value !== 'off',
      version: typeof value === 'string' ? null : value,
    };
  });

const startsText = (s: ServerStarts, from: string): string => {
  switch (s.kind) {
    case 'one':
      return `${from} ${s.version.name}`;
    case 'two':
      return `${from} ${s.first.name}, some ${s.second.name}`;
    case 'range':
      return `${from} ${s.first.name} to ${s.last.name}`;
    case 'some':
      return `some from ${s.version.name}`;
  }
};
const partText = (part: ServerPart): string => {
  if (part.kind === 'all') return '';
  return part.kind === 'markets'
    ? ` in ${part.markets.join(', ')}`
    : ` for ${part.count} of ${part.total} classes`;
};
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The text of a summary as the tables of the contract write it. */
export function say({ state }: ServerSummary): string {
  const version = 'version' in state ? state.version : null;
  const part =
    version &&
    (version.kind === 'at'
      ? `in ${version.version.name}`
      : startsText(version.starts, version.live ? 'from' : 'in'));
  const later =
    'later' in state && state.later
      ? `on ${startsText(state.later.starts, 'from')}${partText(state.later.part)}`
      : null;
  switch (state.kind) {
    case 'no_classes':
      return 'No classes yet';
    case 'on':
      if (!version || !part) return 'On';
      if (version.kind === 'at') return `On ${part}`;
      if (version.starts.kind === 'some') return `On, ${part}`;
      return version.live ? capital(part) : `Will be on ${part}`;
    case 'some_classes': {
      const text = `${state.on} of ${state.total} classes`;
      if (!version || !part) return text;
      const some = version.kind === 'starts' && version.starts.kind === 'some';
      return some ? `${text}, ${part}` : `${text} ${part}`;
    }
    case 'some_markets':
      return [state.only ? `${state.only.join(', ')} only` : 'Some markets', part]
        .filter(Boolean)
        .join(', ');
    case 'off':
      return later ? `Off, ${later}` : 'Off';
    case 'not_recorded':
      return ['Not recorded', state.off && `Off${partText(state.off)}`, later]
        .filter(Boolean)
        .join(', ');
  }
}

/** "TW: Off", "TW: on for 1 of 2 classes", "2 classes Off, 1 not recorded", ... */
export function sayRest({ rest }: ServerSummary): string[] {
  return rest.map((r) => {
    const later = r.later && `${r.later.count} on ${startsText(r.later.starts, 'from')}`;
    if (r.kind === 'classes') {
      return [r.off && `${r.off} Off`, r.notRecorded && `${r.notRecorded} not recorded`, later]
        .filter(Boolean)
        .join(', ');
    }
    if (r.on > 0) return `${r.market}: on for ${r.on} of ${r.total} classes`;
    if (r.off === r.total) return `${r.market}: Off`;
    if (r.notRecorded === r.total) return `${r.market}: Not recorded`;
    return [
      `${r.market}:`,
      [r.off && `${r.off} Off`, r.notRecorded && `${r.notRecorded} not recorded`, later]
        .filter(Boolean)
        .join(', '),
    ].join(' ');
  });
}
