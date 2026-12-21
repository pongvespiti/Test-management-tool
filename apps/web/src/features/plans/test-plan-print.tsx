'use client';

import {
  EMPTY_LIBRARY,
  PLAN_REVIEW_TOPIC,
  DEFAULT_DEVICE_TABLE_SETTINGS,
  type DeviceTableSettings,
  type PrintSetup,
  type SignSlotDTO,
  type TestPlanItemDTO,
  PRINT_MARGIN_MM,
  PRINT_PAPER_MM,
  shownDeviceTable,
} from '@tmt/shared';
import { ArrowLeft, Printer } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useT } from '@/lib/i18n';
import { attachmentUrl } from '@/services/collab';
import { usePlan } from '@/services/plans';
import { signatureUrl, usePlanReviews } from '@/services/reviews';
import { useDeviceLibrary } from '@/services/device-library';
import { useSavePrintSetup, useTestPlan } from '@/services/test-plan';
import { formatDate } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { notifyError } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { DeviceTableView } from './device-table-view';
import { DeviceTableViews } from './device-table-views';
import { PrintSetupPanel } from './print-setup-panel';

const HEADERS = [
  'No.',
  'Topic',
  'Sub No.',
  'Sub topic',
  'Purpose',
  'Test category',
  'Test environment',
  'Device under test',
  'PIC',
  'Result',
  'Doc No.',
  'Remark',
];

const MM_TO_PX = 96 / 25.4;

/** Printable width of the page in CSS pixels. */
export function printableWidth(setup: PrintSetup): number {
  const [short, long] = PRINT_PAPER_MM[setup.paper];
  const width = setup.orientation === 'landscape' ? long : short;
  return Math.floor((width - 2 * PRINT_MARGIN_MM[setup.margins]) * MM_TO_PX);
}

/** The @page rule of the setup: paper, orientation, margins and the page numbers. */
export function pageRule(setup: PrintSetup): string {
  const numbers = setup.pageNumbers
    ? ' @bottom-right { content: "Page " counter(page) " / " counter(pages); font-size: 8pt; }'
    : '';
  return `@page { size: ${setup.paper} ${setup.orientation}; margin: ${PRINT_MARGIN_MM[setup.margins]}mm;${numbers} }`;
}

/** Screen views print in full: no row limits. */
const PRINT_LIMITS: DeviceTableSettings = {
  ...DEFAULT_DEVICE_TABLE_SETTINGS,
  limits: { A: 10_000, B: 10_000, C: 10_000, D: 10_000, fRows: 10_000, fCols: 10_000 },
};

/**
 * The test plan as it is printed or saved as PDF (the browser's "Save as PDF") with the plan's page
 * setup: paper, margins, scaling, repeated headers, sign-off boxes with signatures (or empty, to
 * sign by hand), page breaks, grey rows, pictures and the Device under test style.
 */
export function TestPlanPrintPage() {
  const t = useT();
  const { projectId, project, can } = useProject();
  const params = useParams<{ planId?: string }>();
  const planId = Number(params?.planId ?? 0);
  const [query, setQuery] = useUrlSearchParams();
  const blank = query.get('blank') === '1';
  const plan = usePlan(projectId, planId);
  const doc = useTestPlan(projectId, planId);
  const reviews = usePlanReviews(projectId, planId);
  const library = useDeviceLibrary(projectId).data ?? EMPTY_LIBRARY;
  const saveSetup = useSavePrintSetup(projectId, planId);
  const review = reviews.data?.find((r) => r.topic === PLAN_REVIEW_TOPIC);
  const [draft, setDraft] = useState<PrintSetup | null>(null);
  const setup = draft ?? doc.data?.printSetup ?? null;
  const content = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState(0);
  const zoom =
    setup && setup.fit === 'width' && natural > 0
      ? Math.min(1, printableWidth(setup) / natural)
      : 1;
  const canSave = can('writePlans');

  // Fit to width: measure the document at 100 % and scale it to the printable width of the page.
  useLayoutEffect(() => {
    if (!content.current) return;
    const measured = content.current.scrollWidth / zoom;
    if (Math.abs(measured - natural) > 2) setNatural(measured);
  }, [zoom, natural, setup, doc.data]);

  if (plan.isError) return <ErrorAlert error={plan.error} onRetry={() => void plan.refetch()} />;
  if (doc.isError) return <ErrorAlert error={doc.error} onRetry={() => void doc.refetch()} />;
  if (!plan.data || !doc.data || !setup)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  const p = plan.data;
  const topics = doc.data.topics;

  const change = (next: PrintSetup) => {
    setDraft(next);
    if (canSave)
      saveSetup.mutate(next, {
        onError: (err) => notifyError(err, 'Could not save the page setup'),
      });
  };
  const breaks = new Set(setup.breaks);
  const toggleBreak = (rowId: number) =>
    change({
      ...setup,
      breaks: breaks.has(rowId)
        ? setup.breaks.filter((id) => id !== rowId)
        : [...setup.breaks, rowId],
    });
  const startsPage = (topicIndex: number, rowIndex: number, rowId: number) =>
    breaks.has(rowId) || (setup.breakPerTopic && topicIndex > 0 && rowIndex === 0);

  const box = (label: string, slot: 'approved' | 'checked' | 'made', sign: SignSlotDTO | null) => (
    <td className="w-28 border border-[#8c8c8c] p-0 text-center align-top">
      <div className="border-b border-[#8c8c8c] text-[10px] font-bold">{label}</div>
      <div className="flex h-12 items-center justify-center">
        {!blank && sign && review?.id ? (
          // eslint-disable-next-line @next/next/no-img-element -- served by the API
          <img
            src={signatureUrl(projectId, planId, review.id, slot, sign.at)}
            alt={`Signature of ${sign.by?.displayName ?? ''}`}
            className="max-h-11 max-w-[104px] object-contain"
          />
        ) : null}
      </div>
      <div className="min-h-4 border-t border-[#8c8c8c] text-[9px]">
        {!blank && sign
          ? `${sign.by?.displayName ?? ''}${sign.for ? ` for ${sign.for.displayName}` : ''} · ${formatDate(sign.at)}`
          : ''}
      </div>
    </td>
  );
  const signBoxes = (
    <table className="ml-auto border-collapse" aria-label={t('Signatures')}>
      <tbody>
        <tr>
          {box('Approve', 'approved', review?.approved ?? null)}
          {box('Check', 'checked', review?.checked ?? null)}
          {box('Make', 'made', review?.made ?? null)}
        </tr>
      </tbody>
    </table>
  );
  const pageHeader = (withSigns: boolean) => (
    <div className="flex items-start justify-between gap-6 text-left font-normal">
      <div>
        <h1 className="text-lg font-bold underline">
          {t('Test plan for')} {project.name}
          {p.release ? ` ${p.release.name}` : ''}
        </h1>
        <div className="mt-1">
          {t('Doc No.')} <span className="font-mono">{p.docNo}</span> · {p.title}
        </div>
      </div>
      {withSigns && signBoxes}
    </div>
  );
  // What repeats in the table header (on every page while the header repeats).
  const headRow = (node: React.ReactNode) => (
    <tr>
      <th colSpan={HEADERS.length} className="border-0 px-0 pb-2 font-normal">
        {node}
      </th>
    </tr>
  );

  const cell = (r: TestPlanItemDTO, value: React.ReactNode, cls = '') => (
    <td
      className={`border border-[#b8b8b8] px-1.5 py-1 align-top whitespace-pre-line ${cls}`}
      style={r.notTested ? { background: '#D9D9D9' } : undefined}
    >
      {/* Not tested in this step: a short row, as on the team's form. */}
      {r.notTested ? <div className="max-h-12 overflow-hidden">{value}</div> : value}
    </td>
  );

  const pictures = (r: TestPlanItemDTO, list: TestPlanItemDTO['pictures']['environment']) =>
    (r.notTested ? [] : list).map((a) => (
      // eslint-disable-next-line @next/next/no-img-element -- served by the API
      <img
        key={a.id}
        src={attachmentUrl(projectId, a.id)}
        alt={a.fileName}
        className="mt-1 max-h-32 max-w-[220px] object-contain"
      />
    ));

  const device = (r: TestPlanItemDTO) => {
    const table = shownDeviceTable(r);
    if (!table) return r.shown.device;
    const label = t('Device under test of {no} {subTopic}', { no: r.no, subTopic: r.subTopic });
    if (setup.deviceStyle === 'formal' || setup.deviceStyle === 'A')
      return (
        <DeviceTableView
          table={table}
          variant={setup.deviceStyle === 'formal' ? 'formal' : 'screen'}
          library={library}
          label={label}
        />
      );
    return (
      <DeviceTableViews
        table={table}
        view={setup.deviceStyle}
        settings={PRINT_LIMITS}
        library={library}
        runs={r.deviceRuns}
        axes={{ rows: '', cols: '' }}
        label={label}
        onShowAll={() => undefined}
      />
    );
  };

  const width = printableWidth(setup);
  const tooWide = setup.fit === 'actual' && natural > width;

  return (
    <div className="flex flex-col gap-4">
      <style data-page-setup>{pageRule(setup)}</style>
      <div className="no-print flex flex-wrap items-center gap-3">
        <Button variant="outline" asChild>
          <Link href={routes.testPlanForm(projectId, planId)}>
            <ArrowLeft />

            {t('Back to the test plan')}
          </Link>
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={blank}
            onCheckedChange={(v) =>
              setQuery((prev) => {
                const q = new URLSearchParams(prev);
                if (v) q.set('blank', '1');
                else q.delete('blank');
                return q;
              })
            }
            aria-label={t('Blank signature boxes')}
          />

          {t('Blank signature boxes (to sign by hand)')}
        </label>
        <Button onClick={() => window.print()}>
          <Printer />

          {t('Print / Save as PDF')}
        </Button>
        <span className="text-sm text-muted-foreground">
          {t('For a PDF, choose “Save as PDF” as the printer.')}
        </span>
      </div>
      <PrintSetupPanel setup={setup} onChange={change} readOnly={!canSave} />
      <p className="no-print text-xs text-muted-foreground">
        {t('Preview at the printable width of')} {setup.paper}{' '}
        {t(setup.orientation === 'landscape' ? 'Landscape' : 'Portrait').toLowerCase()}
        {setup.fit === 'width' && zoom < 1
          ? ` · ${t('scaled to {percent} %', { percent: Math.round(zoom * 100) })}`
          : ''}
        .
        {tooWide &&
          ` ${t('The table is wider than the page at 100 % and will be cut: choose “Fit to page width”.')}`}
      </p>

      <div className="overflow-x-auto print:overflow-visible">
        <article
          className="bg-white p-4 text-[11px] text-black shadow-sm print:p-0 print:shadow-none"
          style={{ width: width + 32 }}
          aria-label={t('Printed test plan')}
          data-print-width={width}
        >
          <div ref={content} style={{ zoom }}>
            {setup.pageHeader === 'first'
              ? pageHeader(setup.signBoxes === 'first')
              : setup.signBoxes === 'first' && <div className="mb-2">{signBoxes}</div>}

            <table className="mt-3 w-full border-collapse">
              <thead className={setup.repeatTableHeader ? undefined : 'print-no-repeat'}>
                {setup.pageHeader === 'every'
                  ? headRow(pageHeader(setup.signBoxes === 'every'))
                  : setup.signBoxes === 'every' && headRow(signBoxes)}
                <tr>
                  {HEADERS.map((h) => (
                    <th
                      key={h}
                      className="border border-[#8c8c8c] bg-[#D9D9D9] px-1 py-1 font-bold"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {topics.length === 0 && (
                  <tr>
                    <td colSpan={HEADERS.length} className="border p-2">
                      {t('The test plan has no topics yet.')}
                    </td>
                  </tr>
                )}
                {topics.map((topic, ti) =>
                  topic.rows.map((r, i) => {
                    const newPage = startsPage(ti, i, r.id);
                    return (
                      <tr
                        key={r.id}
                        aria-label={t('Row {no}', { no: r.no })}
                        data-page-break={newPage ? 'true' : undefined}
                        className={cn(
                          setup.longRows === 'move' && 'break-inside-avoid',
                          newPage && 'break-before-page',
                        )}
                        style={newPage ? { borderTop: '2px dashed #339AF0' } : undefined}
                      >
                        {i === 0 && (
                          <>
                            <td
                              rowSpan={topic.rows.length}
                              className="border border-[#b8b8b8] px-1 text-center align-middle font-bold"
                            >
                              {topic.no}
                            </td>
                            <td
                              rowSpan={topic.rows.length}
                              className="border border-[#b8b8b8] px-1 text-center align-middle font-bold"
                            >
                              {topic.name}
                            </td>
                          </>
                        )}
                        {cell(
                          r,
                          <>
                            {(ti > 0 || i > 0) && (
                              <button
                                type="button"
                                className={cn(
                                  'no-print mb-0.5 block rounded px-1 text-[9px] leading-tight whitespace-nowrap',
                                  breaks.has(r.id)
                                    ? 'bg-[#339AF0] text-white'
                                    : 'border border-dashed border-[#adb5bd] text-[#5c6670]',
                                )}
                                aria-pressed={breaks.has(r.id)}
                                aria-label={t('Page break before {no}', { no: r.no })}
                                onClick={() => toggleBreak(r.id)}
                              >
                                {t('Page break')}
                              </button>
                            )}
                            {r.no}
                          </>,
                          'text-center',
                        )}
                        {cell(r, r.subTopic, 'font-bold')}
                        {cell(r, r.purpose)}
                        {cell(r, r.category)}
                        {cell(
                          r,
                          <>
                            {r.environment}
                            {pictures(r, r.pictures.environment)}
                          </>,
                        )}
                        {cell(
                          r,
                          <>
                            {device(r)}
                            {pictures(r, r.pictures.device)}
                          </>,
                        )}
                        {cell(r, r.shown.pic)}
                        {cell(r, r.shown.result, 'font-bold')}
                        {cell(r, r.shown.docNo, 'font-mono')}
                        {cell(r, r.remark)}
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
            {setup.signBoxes === 'last' && (
              <div className="mt-3 break-inside-avoid">{signBoxes}</div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
