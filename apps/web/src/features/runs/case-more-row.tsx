'use client';

import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { TextParts } from '@/components/common/case-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { splitLinks } from '@/lib/case-text';
import { useT } from '@/lib/i18n';
import { PersonChip } from './person-chip';
import { moreGroups, type MoreContent, type MoreGroupKey } from './case-more-model';
import { FieldLabel, TextBlock } from './run-ui';

const GROUP_LABELS: Record<MoreGroupKey, string> = {
  owner: 'Owner',
  references: 'References',
  custom: 'Custom fields',
  note: 'Case note',
};

/** One reference: a link when it is an http(s) address, plain text (an id, a section) otherwise. */
function Reference({ text }: { text: string }) {
  const parts = splitLinks(text);
  const isLink = parts.length === 1 && parts[0]!.kind === 'link';
  return (
    <li className="flex items-start gap-1.5 text-sm [overflow-wrap:anywhere]">
      {isLink && <ExternalLink className="mt-1 size-3.5 shrink-0 text-primary" aria-hidden />}
      <span>
        <TextParts parts={parts} />
      </span>
    </li>
  );
}

/**
 * The thin row under the info box with what does not fit its five items: owner (only when it is not
 * the author), references, custom fields and the case note. Closed it lists only the groups the
 * case has; it is not drawn at all when there are none. Read-only: editing stays in the case editor.
 */
export function CaseMoreRow({ content }: { content: MoreContent }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const groups = moreGroups(content);
  if (groups.length === 0) return null;
  const Chevron = open ? ChevronDown : ChevronRight;
  const summary = groups
    .map((g) => t(GROUP_LABELS[g.key]) + (g.count === null ? '' : ` (${g.count})`))
    .join(', ');

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border">
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-9 w-full justify-start gap-2 rounded-lg px-3 font-normal"
        >
          <Chevron className="size-4 text-muted-foreground" aria-hidden />
          <span className="font-medium">{t('More')}</span>
          <span className="min-w-0 truncate text-muted-foreground">· {summary}</span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-t px-3 py-3 sm:grid-cols-2">
          {content.owner && (
            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t('Owner')}</FieldLabel>
              <PersonChip user={content.owner} loading={false} />
            </div>
          )}
          {content.references.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t('References')}</FieldLabel>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {content.references.map((r) => (
                  <Reference key={r} text={r} />
                ))}
              </ul>
            </div>
          )}
          {content.custom.map(({ def, value }) => (
            <div key={def.key} className="flex min-w-0 flex-col gap-1.5">
              <FieldLabel className="flex items-center gap-1.5">
                {def.label}
                <Badge variant="outline" className="font-normal tracking-normal normal-case">
                  {t('custom|mark')}
                </Badge>
              </FieldLabel>
              <p className="m-0 text-sm whitespace-multiline [overflow-wrap:anywhere]">{value}</p>
            </div>
          ))}
          {content.note && (
            <div className="sm:col-span-2">
              <TextBlock label={t('Case note')} value={content.note} rich />
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
