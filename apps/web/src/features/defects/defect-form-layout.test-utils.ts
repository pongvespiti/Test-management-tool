import { expect } from '@jest/globals';

/** The Defects page and defect page forms keep the one-column layout (no two-column parts). */
export function expectSingleLayout(root: HTMLElement) {
  for (const slot of ['defect-main', 'defect-side', 'defect-body', 'defect-footer'])
    expect(root.querySelector(`[data-slot="${slot}"]`)).toBeNull();
  expect(root.querySelector('form')?.className).not.toContain('@container');
}
