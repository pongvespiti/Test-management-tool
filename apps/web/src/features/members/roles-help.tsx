import type { ProjectRole } from '@tmt/shared';
import { RoleBadge } from '@/components/common/badges';
import { Card } from '@/components/ui/card';
import { useT, type TFunction } from '@/lib/i18n';

const roleRows = (t: TFunction): { role: ProjectRole; text: string }[] => [
  { role: 'viewer', text: t('Read everything in the project and export test cases and reports.') },
  {
    role: 'manager',
    text: t(
      'Reads everything like a viewer, and also sees the Team page and assigns test topics to people and sets due dates, and creates, edits and deletes releases and their builds. Does not record results or edit test cases.',
    ),
  },
  {
    role: 'developer',
    text: t(
      'Reads everything like a viewer, and also works the defects: reports, edits, assigns and moves them, and comments on them. Does not record results, edit test cases or edit plans.',
    ),
  },
  {
    role: 'tester',
    text: t(
      'Also write test cases and shared steps, import from Excel or JUnit, create plans and runs, add, edit and delete the builds of a release, record results, report defects, use Jira and comment.',
    ),
  },
  {
    role: 'lead',
    text: t(
      'Also the team view and topic assignment of a manager, and manage suites and fields, releases and builds, members, report templates, integrations and project settings, approve reviews, delete items and reopen completed plans.',
    ),
  },
];

/** Short explanation of what each project role may do (mirrors PERMISSIONS in @tmt/shared). */
export function RolesHelp() {
  const t = useT();
  return (
    <Card className="gap-3 px-5">
      <h2 className="font-semibold">{t('Roles')}</h2>
      <div className="flex flex-col gap-2">
        {roleRows(t).map((r) => (
          <div key={r.role} className="flex items-start gap-3">
            <div className="w-[72px] flex-none">
              <RoleBadge role={r.role} />
            </div>
            <p className="text-sm text-muted-foreground">{r.text}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
