import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { PaneResizer } from './pane-resizer';

const limits = { min: 200, max: 500, initial: 300, step: 10 };
/** jsdom has no PointerEvent, so a mouse event of the pointer type carries the position. */
const pointer = (type: string, clientX: number, button = 0) =>
  fireEvent(
    screen.getByRole('separator'),
    new MouseEvent(type, { clientX, button, bubbles: true }),
  );

describe('PaneResizer', () => {
  const capture = Element.prototype.setPointerCapture;
  beforeEach(() => {
    Element.prototype.setPointerCapture = () => undefined;
  });
  afterEach(() => {
    Element.prototype.setPointerCapture = capture;
  });

  it('resizes a pane on its right by default: moving left makes it wider', () => {
    const onChange = jest.fn();
    renderWithProviders(<PaneResizer width={300} limits={limits} onChange={onChange} />);
    const handle = screen.getByRole('separator', { name: 'Resize the details pane' });
    expect(handle).toHaveAttribute('title', 'Drag to resize');
    pointer('pointerdown', 600);
    pointer('pointermove', 560);
    pointer('pointerup', 560);
    pointer('pointermove', 400);
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'a'])
      fireEvent.keyDown(handle, { key });
    fireEvent.doubleClick(handle);
    expect(onChange.mock.calls).toEqual([[340], [310], [290], [500], [200]]);
  });

  it('resizes a pane on its left the other way round, and resets on a double click', () => {
    const onChange = jest.fn();
    const onReset = jest.fn();
    renderWithProviders(
      <PaneResizer
        side="left"
        label="Resize the box"
        title="Drag me"
        width={300}
        limits={limits}
        onChange={onChange}
        onReset={onReset}
      />,
    );
    const handle = screen.getByRole('separator', { name: 'Resize the box' });
    expect(handle).toHaveAttribute('title', 'Drag me');
    pointer('pointerdown', 300);
    pointer('pointermove', 340);
    pointer('pointerup', 340);
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End'])
      fireEvent.keyDown(handle, { key });
    expect(onChange.mock.calls).toEqual([[340], [290], [310], [200], [500]]);
    fireEvent.doubleClick(handle);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('starts no drag with the right mouse button', () => {
    const onChange = jest.fn();
    renderWithProviders(<PaneResizer width={300} limits={limits} onChange={onChange} />);
    pointer('pointerdown', 600, 2);
    pointer('pointermove', 560);
    expect(onChange).not.toHaveBeenCalled();
  });
});
