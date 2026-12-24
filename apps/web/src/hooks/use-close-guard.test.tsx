import { describe, expect, it, jest } from '@jest/globals';
import { act, screen } from '@testing-library/react';
import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { answer, clickAppLink, pressOutside, question } from '@/test/leave';
import { mockRouter } from '@/test/mocks/next-navigation';
import { mockNavigation } from '@/test/navigation';
import { renderWithProviders } from '@/test/render';
import { useCloseGuard, useFormClose } from './use-close-guard';

interface Props {
  onClose: () => void;
  saving?: boolean;
  ask?: () => void;
  message?: string;
}

function Form({ onClose, saving, ask, message }: Props) {
  const [text, setText] = useState('');
  const requestClose = useCloseGuard({
    changed: text !== '',
    saving,
    ask,
    message,
    onClose,
  });
  return (
    <>
      <input aria-label="Text" value={text} onChange={(e) => setText(e.currentTarget.value)} />
      <button type="button" onClick={requestClose}>
        Cancel
      </button>
    </>
  );
}

function Host(props: Props) {
  const form = useFormClose(props.onClose);
  return (
    <Dialog open onOpenChange={(o) => !o && form.requestClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Host</DialogTitle>
        <Held {...props} closeRef={form.closeRef} />
      </DialogContent>
    </Dialog>
  );
}

function Held({
  closeRef,
  ...props
}: Props & { closeRef: ReturnType<typeof useFormClose>['closeRef'] }) {
  const [text, setText] = useState('');
  useCloseGuard({ changed: text !== '', onClose: props.onClose, closeRef });
  return <input aria-label="Text" value={text} onChange={(e) => setText(e.currentTarget.value)} />;
}

const open = (props: Partial<Props> = {}) => {
  const onClose = jest.fn<() => void>();
  const view = renderWithProviders(<Form onClose={onClose} {...props} />);
  return { ...view, onClose };
};
const type = (view: ReturnType<typeof open>) => view.user.type(screen.getByLabelText('Text'), 'a');
const cancel = (view: ReturnType<typeof open>) =>
  view.user.click(screen.getByRole('button', { name: 'Cancel' }));

describe('useCloseGuard', () => {
  it('closes at once when nothing was typed, and passes no argument on', async () => {
    const view = open();
    await cancel(view);
    expect(view.onClose.mock.calls).toEqual([[]]);
    expect(question()).not.toBeInTheDocument();
  });

  it('asks before typed text is lost; Keep editing stays, the other closes', async () => {
    const view = open();
    await type(view);
    await cancel(view);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'What you typed is not saved and will be lost.',
    );
    await answer(view.user, 'Keep editing');
    expect(view.onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Text')).toHaveValue('a');
    await cancel(view);
    await answer(view.user, 'Close without saving');
    expect(view.onClose).toHaveBeenCalledTimes(1);
  });

  it('asks the same on Back instead of leaving, and before a link of the app', async () => {
    const browser = mockNavigation();
    const view = open();
    await type(view);
    act(() => browser.back());
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Close without saving?');
    await answer(view.user, 'Keep editing');
    expect(browser.left).toBe(0);
    clickAppLink();
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Leave this page?');
    await answer(view.user, 'Leave page');
    expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/runs');
  });

  it('does nothing while a save is running', async () => {
    const view = open({ saving: true });
    await type(view);
    await cancel(view);
    expect(view.onClose).not.toHaveBeenCalled();
    expect(question()).not.toBeInTheDocument();
  });

  it('asks the question of the place when it has its own', async () => {
    const ask = jest.fn<() => void>();
    const view = open({ ask });
    await type(view);
    await cancel(view);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(question()).not.toBeInTheDocument();
    expect(view.onClose).not.toHaveBeenCalled();
  });

  it('lets the dialog around a form ask through it: Escape, the X and a press outside', async () => {
    const onClose = jest.fn<() => void>();
    const view = renderWithProviders(<Host onClose={onClose} />);
    await view.user.type(screen.getByLabelText('Text'), 'a');
    for (const way of [
      () => view.user.keyboard('{Escape}'),
      () => view.user.click(screen.getByRole('button', { name: 'Close' })),
      () => pressOutside(view.user),
    ]) {
      await way();
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
      await answer(view.user, 'Keep editing');
    }
    expect(onClose).not.toHaveBeenCalled();
  });

  it('lets that dialog close while the form is not there yet', async () => {
    const onClose = jest.fn<() => void>();
    function Empty() {
      const form = useFormClose(onClose);
      return (
        <button type="button" onClick={form.requestClose}>
          Close it
        </button>
      );
    }
    const view = renderWithProviders(<Empty />);
    await view.user.click(screen.getByRole('button', { name: 'Close it' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
