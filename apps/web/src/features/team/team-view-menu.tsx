'use client';

import { GroupByMenu } from '@/components/common/group-by-menu';
import { TEAM_GROUPINGS, type TeamGrouping } from './team-model';

/** "View options · Group by Topic › Suite" of the Topics card (Team board). */
export function TeamViewMenu({ grouping }: { grouping: TeamGrouping }) {
  return <GroupByMenu choices={TEAM_GROUPINGS} value={grouping} />;
}
