import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { mockTableLayout } from '@/test/table-layout';
import { placePins, usePinnedCells } from './pinned-cells';

const widths = (list: Record<string, number>) =>
  Object.entries(list).map(([id, width]) => ({ id, width }));

describe('placePins', () => {
  const columns = widths({ select: 36, id: 90.6, title: 200, status: 70, menu: 50 });

  it('sets each left pin after the pinned ones before it, whatever order they were pinned in', () => {
    expect(placePins(columns, ['status', 'id', 'select'], [], 800)).toEqual({
      select: { side: 'left', offset: 0 },
      id: { side: 'left', offset: 36 },
      status: { side: 'left', offset: 126 },
    });
  });

  it('holds the end columns at the right edge', () => {
    expect(placePins(columns, ['menu', 'id'], ['menu'], 800)).toEqual({
      id: { side: 'left', offset: 0 },
      menu: { side: 'right', offset: 0 },
    });
    expect(placePins(columns, ['menu', 'status'], ['status', 'menu'], 800)).toEqual({
      menu: { side: 'right', offset: 0 },
      status: { side: 'right', offset: 50 },
    });
  });

  it('lets a pin scroll when it would leave no room for the other columns', () => {
    expect(Object.keys(placePins(columns, ['id', 'title', 'menu'], ['menu'], 420))).toEqual([
      'menu',
      'id',
    ]);
  });

  it('ignores a pinned column that is not shown', () => {
    expect(placePins(columns, ['gone'], [], 800)).toEqual({});
  });
});

function Demo({ pinned }: { pinned: string[] }) {
  const ids = ['a', 'b', 'c', 'menu'];
  const [attach, pins] = usePinnedCells(ids, pinned, ['menu']);
  return (
    <Table ref={attach}>
      <TableHeader>
        <TableRow>
          {ids.map((id) => (
            <TableHead key={id} {...pins.cell(id, 'px-2')}>
              {id}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          {ids.map((id) => (
            <TableCell key={id} {...pins.cell(id)}>
              <a href={`#${id}`}>{`${id}1`}</a>
            </TableCell>
          ))}
        </TableRow>
      </TableBody>
    </Table>
  );
}

const head = (name: string) => screen.getByRole('columnheader', { name });

describe('usePinnedCells', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('pins nothing while the whole table fits', () => {
    mockTableLayout(1000, 100);
    render(<Demo pinned={['a', 'menu']} />);
    expect(head('a')).not.toHaveAttribute('data-pin');
    expect(head('a')).not.toHaveClass('sticky');
  });

  it('gives the same pins again while no place changes, so that rows can be kept', () => {
    mockTableLayout(390, 100);
    const seen = new Set<unknown>();
    function Probe() {
      const [attach, pins] = usePinnedCells(['a', 'b'], ['a']);
      seen.add(pins);
      return <Table ref={attach} />;
    }
    const { rerender } = render(<Probe />);
    const before = seen.size;
    rerender(<Probe />);
    expect(seen.size).toBe(before);
  });

  it('holds header and body cells with an opaque background and one edge line', () => {
    mockTableLayout(390, 100);
    const { rerender } = render(<Demo pinned={['a', 'b']} />);
    expect(head('b')).toHaveStyle({ left: '100px' });
    const cell = screen.getByText('b1').closest('td')!;
    expect(cell).toHaveStyle({ left: '100px' });
    expect(cell).toHaveClass('sticky', 'bg-inherit', 'shadow-[1px_0_0_var(--border)]');
    // The line stands after the last of the pinned columns only.
    expect(head('a')).not.toHaveClass('shadow-[1px_0_0_var(--border)]');
    expect(head('a')).toHaveClass('px-2', 'sticky');
    expect(head('menu')).not.toHaveAttribute('data-pin');

    rerender(<Demo pinned={['menu']} />);
    expect(head('a')).not.toHaveAttribute('data-pin');
    expect(head('menu')).toHaveStyle({ right: '0px' });
    expect(head('menu')).toHaveClass('shadow-[-1px_0_0_var(--border)]');
  });

  it('starts the edge fades beside the pinned columns', () => {
    mockTableLayout(390, 100);
    const { rerender } = render(<Demo pinned={['a', 'menu']} />);
    expect(screen.getByTestId('scroll-fade-left')).toHaveStyle({ left: '100px' });
    expect(screen.getByTestId('scroll-fade-right')).toHaveStyle({ right: '100px' });
    rerender(<Demo pinned={[]} />);
    expect(screen.getByTestId('scroll-fade-left')).toHaveStyle({ left: '0px' });
    expect(screen.getByTestId('scroll-fade-right')).toHaveStyle({ right: '0px' });
  });

  it('scrolls a focused control clear of the pinned columns, but not one inside them', () => {
    mockTableLayout(390, 100);
    const scroll = jest.fn();
    const proto = HTMLElement.prototype;
    const saved = proto.scrollIntoView;
    proto.scrollIntoView = scroll;
    try {
      render(<Demo pinned={['a']} />);
      act(() => screen.getByText('a1').focus());
      expect(scroll).not.toHaveBeenCalled();
      act(() => screen.getByText('b1').focus());
      expect(scroll).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
    } finally {
      proto.scrollIntoView = saved;
    }
  });
});
