import { describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';
import { mockApi } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { editorAuth } from '../test-fixtures';
import { SetAppSupportButton } from './set-app-support-button';

describe('Set app support button', () => {
  const open = (count: number) => {
    mockApi({});
    const onClick = jest.fn();
    const view = renderWithProviders(<SetAppSupportButton count={count} onClick={onClick} />, {
      auth: editorAuth(),
    });
    return { onClick, ...view };
  };

  it('opens the panel up to the limit of the backend', async () => {
    const { onClick, user } = open(500);
    await user.click(screen.getByRole('button', { name: 'Set app support' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is off above the limit and says why', async () => {
    const { onClick, user } = open(501);
    await screen.findByText(/^At most 500 models/);
    const button = screen.getByRole('button', { name: 'Set app support' });
    expect(button).toHaveAccessibleDescription(/500/);
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
