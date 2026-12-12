import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { plainStep } from './case-form-model';
import { mockApi, testOptions } from './test-utils';
import { StepsEditor } from './steps-editor';

const noop = () => undefined;
const errorFor = () => undefined;

describe('StepsEditor', () => {
  it('stops adding steps at the case limit of the server', async () => {
    mockApi({
      'GET /options': { ...testOptions(), limits: { ...testOptions().limits, maxCaseSteps: 2 } },
    });
    renderWithProviders(
      <StepsEditor steps={[plainStep('a'), plainStep('b')]} onChange={noop} errorFor={errorFor} />,
    );
    expect(await screen.findByText('At most 2 steps.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add step' })).toBeDisabled();
  });

  it('uses the limit passed by the caller (shared step sets) instead', async () => {
    mockApi({});
    renderWithProviders(
      <StepsEditor steps={[plainStep('a')]} onChange={noop} errorFor={errorFor} max={1} />,
    );
    expect(await screen.findByText('At most 1 steps.')).toBeInTheDocument();
  });
});
