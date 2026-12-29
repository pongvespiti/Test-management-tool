import { describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';
import { useEffect } from 'react';
import { renderWithProviders } from '@/test/render';
import { MessageLine } from './message-line';
import { UndoOfferProvider, useUndoOffer } from './undo-offer';

const messages = [
  { key: 'first', node: <p>First message</p> },
  { key: 'second', node: <p>Second message</p> },
];

function Offer({ onUndo }: { onUndo: () => void }) {
  const undo = useUndoOffer();
  const offer = undo?.offer;
  useEffect(() => {
    offer?.({ kind: 'save', message: 'Saved UOT-002', onUndo, millis: 60_000 });
  }, [offer, onUndo]);
  return null;
}

describe('the message line of the bar', () => {
  it('shows one message and keeps the others behind "+n"', async () => {
    const { user } = renderWithProviders(<MessageLine messages={messages} />);
    expect(screen.getByText('First message')).toBeInTheDocument();
    expect(screen.queryByText('Second message')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '1 more messages' }));
    expect(screen.getByText('Second message')).toBeInTheDocument();
  });

  it('puts Undo beside whatever message is shown', async () => {
    const onUndo = jest.fn();
    const { user } = renderWithProviders(
      <UndoOfferProvider>
        <Offer onUndo={onUndo} />
        <MessageLine messages={messages} />
      </UndoOfferProvider>,
    );
    expect(screen.getByText('First message')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });
});
