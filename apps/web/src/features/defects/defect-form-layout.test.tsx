import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { DefectFormBody, formClass, type DefectFormSlots } from './defect-form-layout';

const KEYS = [
  'link',
  'title',
  'severity',
  'priority',
  'release',
  'team',
  'assignee',
  'foundBuild',
  'fixedBuild',
  'description',
  'steps',
  'expected',
  'actual',
  'foundIn',
  'fixedIn',
  'environment',
  'attachments',
  'externalKey',
  'footer',
] as const;

const slots = (patch: Partial<DefectFormSlots> = {}): DefectFormSlots => ({
  ...(Object.fromEntries(
    KEYS.map((k) => [k, <input key={k} aria-label={k} />]),
  ) as unknown as DefectFormSlots),
  ...patch,
});

const names = () => screen.getAllByLabelText(/.*/).map((el) => el.getAttribute('aria-label'));

describe('DefectFormBody', () => {
  it.each(['single', 'split'] as const)('renders every field in the %s layout', (layout) => {
    render(<DefectFormBody layout={layout} slots={slots()} />);
    for (const k of KEYS) expect(screen.getByLabelText(k)).toBeInTheDocument();
  });

  it("single keeps today's field order", () => {
    render(<DefectFormBody layout="single" slots={slots()} />);
    expect(names()).toEqual([
      'link',
      'title',
      'severity',
      'priority',
      'release',
      'team',
      'assignee',
      'foundBuild',
      'fixedBuild',
      'description',
      'steps',
      'expected',
      'actual',
      'foundIn',
      'fixedIn',
      'environment',
      'attachments',
      'externalKey',
      'footer',
    ]);
  });

  it('split tabs through the main text first, then the side fields, then the buttons', () => {
    const { container } = render(<DefectFormBody layout="split" slots={slots()} />);
    const main = container.querySelector('[data-slot="defect-main"]')!;
    const side = container.querySelector('[data-slot="defect-side"]')!;
    const inside = (el: Element) =>
      Array.from(el.querySelectorAll('input')).map((i) => i.ariaLabel);
    expect(inside(main)).toEqual([
      'link',
      'title',
      'description',
      'steps',
      'expected',
      'actual',
      'attachments',
    ]);
    expect(inside(side)).toEqual([
      'severity',
      'priority',
      'team',
      'assignee',
      'release',
      'foundBuild',
      'fixedBuild',
      'foundIn',
      'fixedIn',
      'environment',
      'externalKey',
    ]);
    expect(names().at(-1)).toBe('footer');
  });

  it('split is one column by default and two only above the container width', () => {
    const { container } = render(<DefectFormBody layout="split" slots={slots()} />);
    const grid = container.querySelector('[data-slot="defect-body"] > div')!;
    expect(grid.className).not.toMatch(/(^|\s)grid-cols-/);
    expect(grid.className).toContain('@4xl:grid-cols-[');
    // Tab follows the screen: no CSS reordering or display:contents anywhere.
    expect(container.innerHTML).not.toMatch(/order-\d|\bcontents\b/);
  });

  it('split scrolls the body and keeps the footer outside it', () => {
    const { container } = render(<DefectFormBody layout="split" slots={slots()} />);
    const body = container.querySelector('[data-slot="defect-body"]')!;
    const footer = container.querySelector('[data-slot="defect-footer"]')!;
    expect(body.className).toContain('overflow-y-auto');
    expect(body.className).toContain('min-h-0');
    expect(footer.className).toContain('shrink-0');
    expect(body.contains(footer)).toBe(false);
    expect(body.nextElementSibling).toBe(footer);
    expect(footer.querySelector('input')?.ariaLabel).toBe('footer');
    expect(formClass('split')).toContain('flex-col');
  });

  it('single has none of the two-column parts', () => {
    const { container } = render(
      <form>
        <DefectFormBody layout="single" slots={slots()} />
      </form>,
    );
    for (const slot of ['defect-main', 'defect-side', 'defect-body', 'defect-footer'])
      expect(container.querySelector(`[data-slot="${slot}"]`)).toBeNull();
    expect(container.innerHTML).not.toContain('@4xl');
  });

  it('split leaves out empty cells so they take no space', () => {
    const { container } = render(
      <DefectFormBody layout="split" slots={slots({ link: null, externalKey: false })} />,
    );
    expect(container.querySelector('[data-slot="defect-main"]')!.children).toHaveLength(5);
    expect(container.querySelector('[data-slot="defect-side"]')!.children).toHaveLength(9);
  });

  it('only the split form is a width container', () => {
    expect(formClass('split')).toContain('@container');
    expect(formClass('single')).not.toContain('@container');
  });
});
