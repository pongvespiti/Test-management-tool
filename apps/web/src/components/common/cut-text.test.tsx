import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { CutText } from './cut-text';

const NAME = 'A suite name that is longer than its column';

/** jsdom has no layout: every text is `text` px wide in a box of `box` px. */
function layout(box: number, text: number) {
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(box);
  jest.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(text);
}

describe('CutText', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('gives a cut text its full text with the keyboard', async () => {
    layout(100, 300);
    const { user } = renderWithProviders(<CutText text={NAME} />);
    expect(screen.queryByRole('tooltip')).toBeNull();
    await user.tab();
    expect(document.activeElement).toHaveTextContent(NAME);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(NAME);
  });

  it('keeps the full text when the page scrolls to the focused text', async () => {
    layout(100, 300);
    const { user } = renderWithProviders(
      <>
        <CutText text={NAME} />
        <button type="button">Next</button>
      </>,
    );
    await user.tab();
    await screen.findByRole('tooltip');
    fireEvent.scroll(document);
    expect(screen.getByRole('tooltip')).toHaveTextContent(NAME);
    await user.tab();
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
  });

  it('closes with Escape', async () => {
    layout(100, 300);
    const { user } = renderWithProviders(<CutText text={NAME} />);
    await user.tab();
    await screen.findByRole('tooltip');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
  });

  it('is no stop for the Tab key when the text fits', async () => {
    layout(300, 300);
    const { user } = renderWithProviders(<CutText text={NAME} />);
    await user.tab();
    expect(screen.getByText(NAME)).not.toHaveFocus();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
