import { beforeEach, describe, expect, it } from '@jest/globals';
import { act, renderHook, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { OPTIONAL_PLAN_COLUMNS, PlanColumnsMenu, useHiddenPlanColumns } from './plan-columns-menu';

describe('useHiddenPlanColumns', () => {
  beforeEach(() => window.localStorage.clear());

  it('hides and shows columns and remembers them in the browser', () => {
    const first = renderHook(() => useHiddenPlanColumns());
    act(() => first.result.current.toggle('Purpose'));
    act(() => first.result.current.toggle('Remark'));
    expect([...first.result.current.hidden].sort()).toEqual(['Purpose', 'Remark']);
    act(() => first.result.current.toggle('Remark'));
    expect([...first.result.current.hidden]).toEqual(['Purpose']);
    first.unmount();

    const again = renderHook(() => useHiddenPlanColumns());
    expect([...again.result.current.hidden]).toEqual(['Purpose']);
    act(() => again.result.current.showAll());
    expect(again.result.current.hidden.size).toBe(0);
  });
});

describe('PlanColumnsMenu', () => {
  it('lists every optional column and offers "Show all columns" only when something is hidden', async () => {
    const { user, rerender } = renderWithProviders(
      <PlanColumnsMenu hidden={new Set()} onToggle={() => {}} onShowAll={() => {}} />,
    );
    await user.click(screen.getByRole('button', { name: 'Columns' }));
    for (const name of OPTIONAL_PLAN_COLUMNS)
      expect(await screen.findByRole('menuitemcheckbox', { name })).toBeChecked();
    expect(screen.getByRole('menuitem', { name: 'Show all columns' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    rerender(
      <PlanColumnsMenu hidden={new Set(['PIC'])} onToggle={() => {}} onShowAll={() => {}} />,
    );
    expect(screen.getByRole('menuitemcheckbox', { name: 'PIC' })).not.toBeChecked();
  });
});
