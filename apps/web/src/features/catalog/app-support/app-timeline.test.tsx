import { afterEach, describe, expect, it } from '@jest/globals';
import type { AppVersionDTO, CatalogAppSupportDTO } from '@tmt/shared';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { makeSupport, makeSupportEntry, makeVersion } from '../test-fixtures';
import { planChanges } from './app-plan-changes';
import { AppTimeline } from './app-timeline';
import { appTimeline } from './app-timeline-model';

const V1 = makeVersion(1, '1.1.6', { releasedOn: '2026-09-15' });
const V2 = makeVersion(2, '1.1.7', { releasedOn: '2026-12-11' });
const V3 = makeVersion(3, '1.1.8');
const V4 = makeVersion(4, '1.1.9');

function draw(
  versions: AppVersionDTO[],
  support: CatalogAppSupportDTO | null,
  history: Parameters<typeof planChanges>[0] = [],
) {
  const timeline = appTimeline(versions, support, planChanges(history))!;
  renderWithProviders(<AppTimeline timeline={timeline} support={support} />);
}

/** Words of each part of the bar, whether it has an icon, and the columns it covers. */
const bar = () =>
  screen
    .getAllByTestId('timeline-segment')
    .map((s) => [s.textContent, s.querySelector('svg') !== null, s.style.gridColumn]);

const stop = (i: number) => screen.getAllByTestId('timeline-stop')[i]!;

describe('AppTimeline', () => {
  afterEach(() => window.localStorage.removeItem('tmt.locale'));

  it('says where the plan starts in words and with an icon', () => {
    draw([V1, V2, V3, V4], makeSupport('planned', V4));
    expect(bar()).toEqual([
      ['Not supported in the app yet', false, '1 / span 3'],
      ['Plan: supported from 1.1.9', true, '4 / span 1'],
    ]);
    expect(screen.queryByText('The numbers match the table below.')).not.toBeInTheDocument();
  });

  it('turns green once support is confirmed, and says what is before it', () => {
    draw([V1, V2, V3], makeSupport('supported', V2));
    expect(bar()).toEqual([
      ['Not supported before 1.1.7', false, '1 / span 1'],
      ['Supported from 1.1.7', true, '2 / span 2'],
    ]);
  });

  it('stays a plan when the version is out and nobody confirmed it', () => {
    draw([V1, V2, V3], makeSupport('planned', V2));
    expect(bar()[1]![0]).toBe('Plan: supported from 1.1.7');
  });

  it.each([
    ['Not planned', makeSupport('not_planned')],
    ['Not set', null],
  ])('says %s over all versions', (words, support) => {
    draw([V1, V2, V3], support);
    expect(bar()).toEqual([[words, false, '1 / span 3']]);
  });

  it('puts today after the last released version, once', () => {
    draw([V1, V2, V3], null);
    expect(within(stop(1)).getByText('Today')).toBeInTheDocument();
    expect(screen.getAllByText('Today')).toHaveLength(1);
  });

  it.each([
    ['before the first', [V3, V4], 0],
    ['after the last', [V1, V2], 1],
  ])('keeps today inside the card when it is %s version', (_where, versions, at) => {
    draw(versions, null);
    const today = within(stop(at)).getByText('Today').parentElement!;
    expect(today).not.toHaveClass('translate-x-1/2');
  });

  it('stacks several changes on one version and marks the newest', () => {
    draw([V1, V2, V3, V4], makeSupport('planned', V3), [
      makeSupportEntry(1, null, ['planned', V3]),
      makeSupportEntry(2, ['planned', V3], ['planned', V4]),
      makeSupportEntry(3, ['planned', V4], ['planned', V3]),
    ]);
    const marks = within(stop(2)).getAllByRole('listitem');
    expect(marks.map((m) => m.textContent)).toEqual([
      expect.stringMatching(/^1First plan/),
      expect.stringMatching(/^3Moved earlier/),
    ]);
    expect(within(marks[1]!).getByText(/Moved earlier/)).toHaveClass('font-semibold');
    expect(screen.getByText('The numbers match the table below.')).toBeInTheDocument();
  });

  it('can be reached by keyboard, to scroll a long run', () => {
    const many = Array.from({ length: 12 }, (_, i) => makeVersion(i + 1, `2.${i}`));
    draw(many, makeSupport('planned', many[11]!), [
      makeSupportEntry(1, null, ['planned', many[0]!]),
    ]);
    expect(screen.getAllByTestId('timeline-stop')).toHaveLength(12);
    const region = screen.getByRole('region', { name: 'Timeline by app version' });
    expect(region).toHaveAttribute('tabindex', '0');
  });

  it('reads in Thai', () => {
    window.localStorage.setItem('tmt.locale', 'th');
    draw([V1, V2, V3], makeSupport('planned', V3));
    expect(bar().map(([words]) => words)).toEqual([
      'แอปยังไม่รองรับ',
      'ตามแผน: รองรับตั้งแต่ 1.1.8 เป็นต้นไป',
    ]);
  });
});
