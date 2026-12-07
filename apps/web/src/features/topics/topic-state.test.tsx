import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { translate } from '@/lib/i18n';
import { TOPIC_STATE_LABELS, TopicStatePill } from './topic-state';

describe('TopicStatePill', () => {
  it('shows the English state name', () => {
    render(<TopicStatePill state="in_progress" />);
    expect(screen.getByText('In progress')).toBeInTheDocument();
  });

  it('has a Thai name for every state', () => {
    for (const label of Object.values(TOPIC_STATE_LABELS)) {
      expect(translate('th', label)).not.toBe(label);
    }
  });
});
