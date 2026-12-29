'use client';

/**
 * Who gets the ticked runs. It gets the runs and the people as props and knows nothing of the Team
 * page, so that another list can use it (contract 4.2).
 */
import type { TeamLoadRowDTO, TeamReleaseChoice, UserRef } from '@tmt/shared';
import { useState, type KeyboardEvent, type Ref } from 'react';
import { SearchInput } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/features/collab/user-avatar';
import { formatNumber, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { TeamPick } from '../picks';
import { canPick, inOrder, previewRows, type DueChoice, type PreviewRow } from '../preview';
import type { Target } from '../send';
import { TOUCH } from '../team-grid';
import { ChosenRuns, Summary } from './chosen';
import { DueField } from './due-choice';
import { PersonChoice } from './people-choice';

export interface AssignPanelProps {
  picks: TeamPick[];
  /** The loads; undefined when they could not be read: then without before and after. */
  loads: readonly TeamLoadRowDTO[] | undefined;
  /** Who may be given runs, for the list without loads. */
  people: readonly UserRef[];
  /** Set when the loads failed: asks for them again. */
  onLoadAgain?: () => void;
  choice: TeamReleaseChoice;
  activeIds: ReadonlySet<number>;
  today: string;
  /** Ticked runs the list does not show. */
  hidden: number;
  onShowHidden: () => void;
  /** Runs somebody has, of the groups ticked. */
  offered: number;
  onInclude: () => void;
  counting: boolean;
  countFailed: boolean;
  onCountAgain: () => void;
  /** No request can be sent: one is running, or the limit is not known yet. */
  disabled: boolean;
  onAssign: (target: Target, due: DueChoice) => void;
  onRemove: (id: number) => void;
  onClear: () => void;
  /** Esc: back to the list, the ticks stay. */
  onLeave: () => void;
  findRef: Ref<HTMLInputElement>;
  /** The list of chosen runs (left out on a phone, to keep the people in view). */
  showChosen: boolean;
}

/** The order is that of the last tick: names do not move while the choice is made. */
function useFrozenOrder(rows: PreviewRow[], picks: readonly TeamPick[]): PreviewRow[] {
  const key = `${picks.map((p) => p.id).join(',')}:${rows.length}`;
  const [frozen, setFrozen] = useState({ key, order: rows.map((r) => r.user.id) });
  if (frozen.key !== key) setFrozen({ key, order: rows.map((r) => r.user.id) });
  return inOrder(rows, frozen.order);
}

export function AssignPanel(props: AssignPanelProps) {
  const t = useT();
  const { picks, loads, choice, activeIds, today, disabled, onAssign, findRef } = props;
  const [due, setDue] = useState<DueChoice>({ mode: 'keep' });
  const [term, setTerm] = useState('');
  const [pointed, setPointed] = useState<number | null>(null);
  const rows = useFrozenOrder(
    previewRows(loads ?? [], picks, { choice, activeIds, today, due }),
    picks,
  );
  const wanted = term.trim().toLowerCase();
  const matches = (name: string) => !wanted || name.toLowerCase().includes(wanted);
  const listed = rows.filter((r) => matches(r.user.displayName));
  const plain = loads ? [] : props.people.filter((u) => matches(u.displayName));
  const choosable = loads ? listed.filter(canPick).map((r) => r.user.id) : plain.map((u) => u.id);
  // Enter starts on the first person who holds none of the ticked runs.
  const first = listed.find((r) => canPick(r) && r.held === 0)?.user.id ?? choosable[0];
  const active = pointed !== null && choosable.includes(pointed) ? pointed : first;
  const most = Math.max(...rows.map((r) => Math.max(r.before.left, r.gets.left)), 0);
  const off = disabled || props.counting || picks.length === 0;

  const onKeys = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const at = choosable.indexOf(active ?? -1) + (event.key === 'ArrowDown' ? 1 : -1);
      setPointed(choosable[Math.min(Math.max(at, 0), choosable.length - 1)] ?? null);
    } else if (event.key === 'Enter' && active !== undefined && !off) {
      onAssign(active, due);
    } else return;
    event.preventDefault();
  };

  return (
    <section
      aria-label={t('Assign runs')}
      className="bg-accent/40 text-[13px]"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          props.onLeave();
        }
      }}
    >
      <div className="flex flex-col gap-2 p-3">
        <div data-sheet-head className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">
            {t('Assign {runs}', { runs: pluralize(picks.length, 'run') })}
          </h2>
          <Button variant="ghost" size="sm" className={`ml-auto ${TOUCH}`} onClick={props.onClear}>
            {t('Clear|ticks')}
          </Button>
        </div>
        {props.counting && (
          <p role="status" className="animate-pulse text-muted-foreground">
            {t('Counting')}
          </p>
        )}
        {props.countFailed && (
          <p className="flex flex-wrap items-center gap-2 text-destructive">
            {t('Could not count the runs')}
            <Button variant="outline" size="sm" className={TOUCH} onClick={props.onCountAgain}>
              {t('Try again')}
            </Button>
          </p>
        )}
        <Summary picks={picks} />
        {props.hidden > 0 && (
          <p className="flex flex-wrap items-center gap-x-2 font-medium text-warning">
            {t('{hidden} of {count} chosen are not shown', {
              hidden: formatNumber(props.hidden),
              count: formatNumber(picks.length),
            })}
            <Button
              variant="link"
              size="sm"
              className={`h-auto p-0 ${TOUCH}`}
              onClick={props.onShowHidden}
            >
              {t('Show them')}
            </Button>
          </p>
        )}
        {props.offered > 0 && (
          <Button
            variant="outline"
            size="sm"
            className={`w-fit bg-card ${TOUCH}`}
            onClick={props.onInclude}
          >
            {t('Include {runs} somebody has', { runs: pluralize(props.offered, 'run') })}
          </Button>
        )}
        {props.showChosen && <ChosenRuns picks={picks} onRemove={props.onRemove} />}
        <SearchInput
          ref={findRef}
          value={term}
          onValueChange={setTerm}
          onKeyDown={onKeys}
          aria-label={t('Find person')}
          placeholder={t('Find person')}
          className="bg-card"
        />
        <DueField
          value={due}
          today={today}
          disabled={off}
          onChange={setDue}
          onOnlyDate={() => onAssign('keep', due)}
        />
      </div>
      {props.onLoadAgain && (
        <div className="flex flex-col items-start gap-1 border-t bg-warning/10 px-3 py-2">
          <p className="font-medium text-destructive">{t('Could not load the load per person')}</p>
          <p className="text-muted-foreground">
            {t('You can still assign, without before and after')}
          </p>
          <Button variant="outline" size="sm" className={TOUCH} onClick={props.onLoadAgain}>
            {t('Try again')}
          </Button>
        </div>
      )}
      <p className="flex justify-between border-y bg-muted px-3 py-1.5 text-[12px] text-muted-foreground">
        <span>{t('Person')}</span>
        {loads && <span>{t('Cases left: now → after')}</span>}
      </p>
      <ul aria-label={t('Give to')} className="divide-y bg-card">
        {picks.some((p) => p.tester) && (
          <li className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="font-medium">{t('No one (take the run back)')}</span>
            <Button
              size="sm"
              variant="outline"
              className={TOUCH}
              disabled={off}
              onClick={() => onAssign(null, due)}
            >
              {t('Take back')}
            </Button>
          </li>
        )}
        {listed.map((row) => (
          <PersonChoice
            key={row.user.id}
            row={row}
            most={most}
            active={row.user.id === active}
            disabled={off}
            onPoint={() => setPointed(row.user.id)}
            onAssign={() => onAssign(row.user.id, due)}
          />
        ))}
        {plain.map((u) => (
          <li
            key={u.id}
            aria-label={u.displayName}
            className={cn('flex items-center gap-2 px-3 py-2', u.id === active && 'bg-accent')}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <UserAvatar user={u} size={24} />
              <span className="min-w-0 break-words font-medium">{u.displayName}</span>
            </span>
            <Button
              size="sm"
              variant="outline"
              className={TOUCH}
              disabled={off}
              aria-label={t('Assign to {name}', { name: u.displayName })}
              onClick={() => onAssign(u.id, due)}
            >
              {t('Assign')}
            </Button>
          </li>
        ))}
      </ul>
      <p className="border-t px-3 py-2 text-[12px] text-muted-foreground">
        {t('Up and Down choose a person, Enter assigns, Esc goes back to the list')}
      </p>
    </section>
  );
}
