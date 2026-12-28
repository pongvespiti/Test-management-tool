'use client';

import type { CatalogCompareUnitDTO, CatalogEarlierTestDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { RichText } from '@/components/common/rich-text';
import { TableCell } from '@/components/ui/table';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { RunCode } from '../approvals/proposal-parts';
import { CELL_RING } from '../matrix-cell-styles';
import { needsPlan, testLines, type CompareTests } from './compare-tests-model';
import { testedAppText, testStateText } from './compare-tests-texts';

/** Tested before, Tested on, App and suite. */
export const TEST_COLUMNS = 3;
const LINE_HEIGHT = 20;
const LINE = 'block truncate leading-5';
const SMALL = 'text-[13px] text-muted-foreground';

interface TestsProps {
  /** Class code of the unit. */
  code: string;
  /** Undefined = not known (yet). */
  of: CatalogCompareUnitDTO | undefined;
  status: CompareTests['status'];
  repeated: ReadonlySet<string>;
  /** Every run is shown, not only the newest. */
  isOpen: boolean;
  onToggle: () => void;
  className: string;
}

/** The three cells that say what was already tested on a unit with its current set. */
export function CompareTestsCells(props: TestsProps) {
  const { of, status, className, repeated, code, isOpen, onToggle } = props;
  const t = useT();
  if (!of)
    return (
      <TableCell colSpan={TEST_COLUMNS} className={cn(className, SMALL)}>
        <span className={LINE}>
          {status === 'failed' ? t('Earlier tests could not be read') : t('Loading…')}
        </span>
      </TableCell>
    );
  if (of.tests.length === 0) return <NotTested {...props} previous={of.previous} />;
  const shown = isOpen ? of.tests : of.tests.slice(0, 1);
  const more = of.tests.length - 1;
  const cell = (part: (test: CatalogEarlierTestDTO) => ReactNode, below?: ReactNode) => (
    <TableCell className={className}>
      <div className="flex flex-col gap-2">
        {shown.map((test) => (
          <div
            key={test.evidenceNo}
            style={{ height: testLines(test, repeated) * LINE_HEIGHT }}
            className="overflow-clip [overflow-clip-margin:3px]"
          >
            {part(test)}
          </div>
        ))}
      </div>
      {below}
    </TableCell>
  );
  return (
    <>
      {cell(
        (test) => (
          <TestedRun test={test} repeated={repeated} />
        ),
        more > 0 && (
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={onToggle}
            className={cn(
              'text-left text-[13px] leading-6 text-primary hover:underline',
              CELL_RING,
            )}
          >
            {isOpen ? t('Show the newest only') : t('and {n} more|runs', { n: more })}
            <span className="sr-only"> {t('of {code}|runs', { code })}</span>
          </button>
        ),
      )}
      {cell((test) =>
        test.testedOn ? (
          <span className={LINE}>{formatDate(test.testedOn)}</span>
        ) : (
          <span className={cn(LINE, SMALL, 'leading-5')}>{t('No test date')}</span>
        ),
      )}
      {cell((test) => {
        const app = testedAppText(test, t);
        return (
          <>
            <span title={app} className={cn(LINE, !test.appVersion && cn(SMALL, 'leading-5'))}>
              {app}
            </span>
            <span title={test.suite} className={cn(LINE, SMALL, 'leading-5')}>
              {test.suite}
            </span>
          </>
        );
      })}
    </>
  );
}

function TestedRun({
  test,
  repeated,
}: {
  test: CatalogEarlierTestDTO;
  repeated: ReadonlySet<string>;
}) {
  const t = useT();
  const { place } = test;
  const state = testStateText(test, t);
  const small = cn(LINE, SMALL, 'leading-5');
  return (
    <>
      <span className={LINE}>
        <RunWithNumber test={test} />
      </span>
      {place && needsPlan(test, repeated) && (
        <span title={place.planDocNo} className={small}>
          {place.planDocNo}
        </span>
      )}
      <span title={state} className={small}>
        {state}
      </span>
      {test.asDevelop && <span className={small}>{t('Tested as Develop')}</span>}
    </>
  );
}

/** A link to the run, or the code with the evidence number of a run of another project. */
function RunWithNumber({ test }: { test: CatalogEarlierTestDTO }) {
  return (
    <>
      <RunCode evidence={test} />
      {!test.place && (
        <>
          {' '}
          <MonoId className="font-normal text-muted-foreground">{test.evidenceNo}</MonoId>
        </>
      )}
    </>
  );
}

function NotTested({
  previous,
  repeated,
  className,
}: TestsProps & { previous: CatalogEarlierTestDTO | null }) {
  const t = useT();
  const plan = previous && needsPlan(previous, repeated) ? previous.place?.planDocNo : null;
  return (
    <TableCell colSpan={TEST_COLUMNS} className={cn(className, SMALL, 'whitespace-normal')}>
      <span className="block leading-5">{t('Not tested yet|unit')}</span>
      {previous && (
        <span className="block leading-5 [overflow-wrap:anywhere]">
          <RichText
            text="Previous set: {run}, {date}"
            values={{
              run: (
                <>
                  <RunWithNumber test={previous} />
                  {plan && ` (${plan})`}
                </>
              ),
              date: previous.testedOn ? formatDate(previous.testedOn) : t('no test date'),
            }}
          />
        </span>
      )}
    </TableCell>
  );
}
