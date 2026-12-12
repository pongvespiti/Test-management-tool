'use client';

import { ListPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { matchLabel } from '@/components/common/combobox-select';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { useCaseSets, useChangeCaseSetCases, useCreateCaseSet } from '@/services/case-sets';

/** Bulk action: put the selected cases in an existing case set of the suite, or in a new one. */
export function AddToCaseSet({
  suiteId,
  ids,
  onDone,
  className,
}: {
  suiteId: number;
  ids: number[];
  onDone: () => void;
  className?: string;
}) {
  const t = useT();
  const { projectId } = useProject();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const sets = useCaseSets(projectId, suiteId, open);
  const add = useChangeCaseSetCases(projectId);
  const create = useCreateCaseSet(projectId);
  const name = search.trim();
  const exists = (sets.data ?? []).some((s) => s.name.toLowerCase() === name.toLowerCase());

  const finish = (message: string) => {
    notifySuccess(message);
    setOpen(false);
    onDone();
  };

  const addTo = async (id: number, setName: string) => {
    try {
      await add.mutateAsync({ id, caseIds: ids, remove: false });
      finish(translateNow('Added to “{name}”.', { name: setName }));
    } catch (err) {
      notifyError(err, 'Could not add the cases to the set');
    }
  };

  const createNew = async () => {
    try {
      await create.mutateAsync({ suiteId, name, caseIds: ids });
      finish(translateNow('Case set “{name}” created.', { name }));
    } catch (err) {
      notifyError(err, 'Could not create the case set');
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setSearch('');
      }}
    >
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className={className}>
          <ListPlus />
          {t('Add to case set')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[320px] p-0">
        <Command filter={matchLabel}>
          <CommandInput
            placeholder={t('Find or name a set…')}
            value={search}
            onValueChange={setSearch}
            autoFocus
          />
          <CommandList className="max-h-[260px]">
            <CommandEmpty>{sets.isPending ? t('Loading…') : t('No case sets yet')}</CommandEmpty>
            {(sets.data ?? []).length > 0 && (
              <CommandGroup heading={t('Case sets of this suite')}>
                {(sets.data ?? []).map((s) => (
                  <CommandItem
                    key={s.id}
                    value={`set:${s.id}`}
                    keywords={[s.name]}
                    disabled={add.isPending}
                    onSelect={() => void addTo(s.id, s.name)}
                  >
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    <span className="text-xs text-muted-foreground">{s.caseCount}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {name && !exists && (
            <div className="border-t p-1">
              <Button
                size="sm"
                variant="ghost"
                className="w-full justify-start"
                loading={create.isPending}
                onClick={() => void createNew()}
              >
                <Plus />
                {t('New case set “{name}”', { name })}
              </Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
