import { expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { ModelSelectionBar } from './model-selection-bar';

function Page() {
  const [count, setCount] = useState(3);
  return (
    <main tabIndex={-1}>
      {count > 0 && (
        <ModelSelectionBar count={count} hidden={1} onClear={() => setCount(0)}>
          <button type="button">Set app support</button>
        </ModelSelectionBar>
      )}
    </main>
  );
}

it('gives the focus to the page content when Clear selection takes the bar away', async () => {
  const user = userEvent.setup();
  render(<Page />);
  expect(screen.getByRole('status')).toHaveTextContent('3 models selected, 1 not shown');
  screen.getByRole('button', { name: 'Clear selection' }).focus();
  await user.keyboard('{Enter}');
  expect(screen.queryByRole('region', { name: 'Selected rows' })).not.toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveFocus();
});
