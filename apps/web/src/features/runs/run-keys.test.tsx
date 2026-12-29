import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { RESULT_SHORTCUTS } from '@tmt/shared';
import { resultFromCode } from '@/components/common/result-buttons';
import { urlParams } from '../cases/test-utils';
import { rc2, rc3, renderRun, savedRow, wideScreen } from './run-test-setup';

/** A key as a Thai layout sends it: a Thai character with the code of the physical key. */
const thai = (key: string, code: string, extra: object = {}) =>
  fireEvent.keyDown(document.body, { key, code, ...extra });
const pressed = (name: string) => screen.queryByRole('button', { name, pressed: true });
const PUT_102 = '/projects/3/run-cases/102/result';
const PUT_103 = '/projects/3/run-cases/103/result';

const open = () =>
  renderRun('/projects/3/runs/7?case=102', {
    handlers: { [`PUT ${PUT_102}`]: savedRow(rc2), [`PUT ${PUT_103}`]: savedRow(rc3) },
  });

describe('keys of the run page with a Thai layout', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reads every result key from the physical key', () => {
    for (const [status, letter] of Object.entries(RESULT_SHORTCUTS)) {
      expect(resultFromCode(`Key${letter}`)).toBe(status);
    }
    expect(resultFromCode('KeyJ')).toBeNull();
    expect(resultFromCode('KeyK')).toBeNull();
    expect(resultFromCode('Digit1')).toBeNull();
  });

  it('chooses, saves and moves with Thai characters', async () => {
    const { api, sync } = open();
    await screen.findByRole('heading', { name: 'Fan speed' });
    thai('ื', 'KeyN');
    expect(pressed('NG')).toBeInTheDocument();
    thai('น', 'KeyO');
    expect(pressed('OK')).toBeInTheDocument();
    thai('Enter', 'Enter');
    await waitFor(() => expect(api.find('PUT', PUT_102)).toHaveLength(1));
    expect(api.find('PUT', PUT_102)[0]!.body).toMatchObject({ status: 'ok' });
    sync();
    // Save and next goes to the next untested case (103 has its result).
    await screen.findByRole('heading', { name: 'Timer schedule' });
    thai('า', 'KeyK');
    expect(urlParams().case).toBe('103');
    sync();
    thai('่', 'KeyJ');
    expect(urlParams().case).toBe('104');
  });

  it('holds keys until the next case is on screen; a held key counts once', async () => {
    const { api, sync } = open();
    await screen.findByRole('heading', { name: 'Fan speed' });
    thai('น', 'KeyO');
    thai('Enter', 'Enter');
    // The address has not caught up: the old case is still on screen.
    thai('ื', 'KeyN');
    thai('ื', 'KeyN', { repeat: true });
    thai('Enter', 'Enter', { repeat: true });
    await waitFor(() => expect(api.find('PUT', PUT_102)).toHaveLength(1));
    expect(api.find('PUT', PUT_102)[0]!.body).toMatchObject({ status: 'ok' });
    sync();
    await screen.findByRole('heading', { name: 'Timer schedule' });
    await waitFor(() => expect(pressed('NG')).toBeInTheDocument());
    expect(api.find('PUT', '/projects/3/run-cases/104/result')).toHaveLength(0);
  });

  it('uses one Enter that was pressed for the case that was on its way', async () => {
    const { api, sync } = open();
    await screen.findByRole('heading', { name: 'Fan speed' });
    thai('่', 'KeyJ');
    thai('ิ', 'KeyB');
    thai('Enter', 'Enter');
    thai('Enter', 'Enter');
    sync();
    await waitFor(() => expect(api.find('PUT', PUT_103)).toHaveLength(1));
    expect(api.find('PUT', PUT_103)[0]!.body).toMatchObject({ status: 'blocked' });
    expect(api.find('PUT', PUT_102)).toHaveLength(0);
  });

  it('drops held keys when the case is left before it is on screen', async () => {
    const { api, sync } = open();
    await screen.findByRole('heading', { name: 'Fan speed' });
    thai('\u0e48', 'KeyJ');
    thai('\u0e34', 'KeyB');
    thai('\u0e32', 'KeyK');
    sync();
    await screen.findByRole('heading', { name: 'Fan speed' });
    await new Promise((done) => setTimeout(done, 20));
    thai('\u0e48', 'KeyJ');
    sync();
    await screen.findByRole('heading', { name: 'Wi-Fi pairing' });
    await new Promise((done) => setTimeout(done, 20));
    expect(pressed('Blocked')).not.toBeInTheDocument();
    expect(api.find('PUT', PUT_103)).toHaveLength(0);
  });

  it('does not move on while an Enter waits for its case', async () => {
    const { api, sync } = open();
    await screen.findByRole('heading', { name: 'Fan speed' });
    thai('\u0e48', 'KeyJ');
    thai('\u0e34', 'KeyB');
    thai('Enter', 'Enter');
    thai('\u0e48', 'KeyJ');
    expect(urlParams().case).toBe('103');
    sync();
    await waitFor(() => expect(api.find('PUT', PUT_103)).toHaveLength(1));
    expect(api.find('PUT', PUT_103)[0]!.body).toMatchObject({ status: 'blocked' });
  });
});
