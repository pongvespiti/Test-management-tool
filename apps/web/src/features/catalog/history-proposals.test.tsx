import { describe, expect, it } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import type { CatalogHistoryEntryDTO, CatalogProposalRefDTO } from '@tmt/shared';
import { mockApi, openUrl } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { HistoryTab } from './history-tab';
import {
  LEAD,
  makeEntry,
  makeEvidence,
  makeModel,
  makeNewSetProposal,
  makeProposal,
  TESTER,
} from './test-fixtures';

const correction = makeProposal();
const newSet = makeNewSetProposal();
const ref = (over: Partial<CatalogProposalRefDTO> = {}): CatalogProposalRefDTO => ({
  id: 21,
  origin: 'classes',
  status: 'waiting',
  kind: 'id_correction',
  senderHidden: false,
  note: correction.note,
  decisionNote: null,
  runLeft: false,
  evidence: makeEvidence(),
  ...over,
});
const { eepromIndoor: wrongId, ...others } = correction.ids;
const sent = (over: Partial<CatalogHistoryEntryDTO> = {}): CatalogHistoryEntryDTO =>
  makeEntry({
    entityType: 'proposal',
    entityId: 21,
    classId: 500,
    size: 50,
    action: 'proposed',
    source: 'proposal',
    before: { ...others, eepromIndoor: 'EE-2261', label: 'final', validFrom: null },
    after: { ...others, eepromIndoor: wrongId, label: 'final', validFrom: null },
    user: TESTER,
    proposal: ref(),
    ...over,
  });

function open(...entries: CatalogHistoryEntryDTO[]) {
  openUrl('/catalog/7?tab=history');
  mockApi({ 'GET /catalog/history': entries });
  renderWithProviders(<HistoryTab model={makeModel()} />);
}
const cells = async () => {
  const [, row] = await screen.findAllByRole('row');
  return within(row!).getAllByRole('cell');
};

describe('requests in the history of a model', () => {
  it('tells what was proposed, that it waits, why and where it was read', async () => {
    open(sent());
    const [person, what, before, after, reason] = await cells();
    expect(person).toHaveTextContent('Demo Tester');
    expect(what).toHaveTextContent('Class 50Waiting for approvalCorrection proposed');
    // Only what differs, and a correction has no start.
    expect(before!.textContent).toBe('EEPROM indoorEE-2261');
    expect(after!.textContent).toBe('EEPROM indoorEE-2216');
    expect(reason).toHaveTextContent('Two digits were swapped when it was typed. RUN-9');
    expect(within(reason!).getByRole('link', { name: 'RUN-9' })).toBeInTheDocument();
  });

  it('shows the whole of a new set, and no pill once it is decided', async () => {
    open(
      sent({
        size: 60,
        before: null,
        after: { ...newSet.ids, label: 'develop', validFrom: '2026-12-19' },
        proposal: ref({ kind: 'new_configuration', status: 'approved' }),
      }),
    );
    const [, what, before, after] = await cells();
    expect(what!.textContent).toBe('Class 60SW/EEPROM set proposed');
    expect(before).toHaveTextContent('—');
    expect(after).toHaveTextContent('SW-4122');
    expect(after).toHaveTextContent('Dec 19, 2026');
    expect(after).toHaveTextContent('Develop');
  });

  it('gives the reason of the answer, not the note of the sender', async () => {
    open(
      sent({
        action: 'rejected',
        before: null,
        user: LEAD,
        proposal: ref({ status: 'rejected', decisionNote: 'Read it again.' }),
      }),
    );
    const [person, what, , , reason] = await cells();
    expect(person).toHaveTextContent('Demo Lead');
    expect(what).toHaveTextContent('Request rejected');
    expect(reason).toHaveTextContent('Read it again. RUN-9');
  });

  it('gives an approved correction its reason too', async () => {
    open(
      sent({
        entityType: 'class',
        entityId: 500,
        action: 'corrected',
        user: LEAD,
        proposal: ref({ status: 'approved' }),
      }),
    );
    const [, what, , , reason] = await cells();
    expect(what).toHaveTextContent('ID corrected');
    expect(reason).toHaveTextContent('Two digits were swapped');
  });

  it('says that a person and a note of another project are hidden, not missing', async () => {
    const hidden = ref({
      senderHidden: true,
      note: null,
      evidence: makeEvidence({ place: null }),
    });
    open(sent({ user: null, proposal: hidden }));
    const [person, , , , reason] = await cells();
    expect(person).toHaveTextContent('A person of another project');
    expect(reason).toHaveTextContent('The note is not shown: it is of another project.');
    expect(reason).toHaveTextContent('RUN-9');
    expect(within(reason!).queryByRole('link')).not.toBeInTheDocument();
  });

  it('says so too for a rejection, which always has a reason', async () => {
    const hidden = ref({ status: 'rejected', senderHidden: true, note: null });
    open(sent({ action: 'rejected', before: null, user: LEAD, proposal: hidden }));
    const [person, , , , reason] = await cells();
    expect(person).toHaveTextContent('Demo Lead');
    expect(reason).toHaveTextContent('The note is not shown: it is of another project. RUN-9');
  });
});
