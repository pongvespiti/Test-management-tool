'use client';

import { PLAN_REVIEW_TOPIC, type SignSlotDTO, type TestPlanItemDTO } from '@tmt/shared';
import { ArrowLeft, Printer } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { attachmentUrl } from '@/services/collab';
import { usePlan } from '@/services/plans';
import { signatureUrl, usePlanReviews } from '@/services/reviews';
import { useTestPlan } from '@/services/test-plan';
import { formatDate } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { DeviceTableView, shownDeviceTable } from './device-table-view';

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

/**
 * The test plan as it is printed or saved as PDF (the browser's "Save as PDF"): A4 landscape,
 * sign-off boxes with signatures (or empty, to sign by hand), grey rows and pictures.
 */
export function TestPlanPrintPage() {
  const { projectId, project } = useProject();
  const params = useParams<{ planId?: string }>();
  const planId = Number(params?.planId ?? 0);
  const [query, setQuery] = useUrlSearchParams();
  const blank = query.get('blank') === '1';
  const plan = usePlan(projectId, planId);
  const doc = useTestPlan(projectId, planId);
  const reviews = usePlanReviews(projectId, planId);
  const review = reviews.data?.find((r) => r.topic === PLAN_REVIEW_TOPIC);

  if (plan.isError) return <ErrorAlert error={plan.error} onRetry={() => void plan.refetch()} />;
  if (doc.isError) return <ErrorAlert error={doc.error} onRetry={() => void doc.refetch()} />;
  if (!plan.data || !doc.data)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  const p = plan.data;
  const topics = doc.data.topics;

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

  const cell = (r: TestPlanItemDTO, value: React.ReactNode, cls = '') => (
    <td
      className={`border border-[#b8b8b8] px-1.5 py-1 align-top whitespace-pre-line ${cls}`}
      style={r.notTested ? { background: '#D9D9D9' } : undefined}
    >
      {value}
    </td>
  );

  const pictures = (list: TestPlanItemDTO['pictures']['environment']) =>
    list.map((a) => (
      // eslint-disable-next-line @next/next/no-img-element -- served by the API
      <img
        key={a.id}
        src={attachmentUrl(projectId, a.id)}
        alt={a.fileName}
        className="mt-1 max-h-32 max-w-[220px] object-contain"
      />
    ));

  return (
    <div className="flex flex-col gap-4">
      <style>{'@page { size: A4 landscape; margin: 8mm; }'}</style>
      <div className="no-print flex flex-wrap items-center gap-3">
        <Button variant="outline" asChild>
          <Link href={routes.testPlanForm(projectId, planId)}>
            <ArrowLeft />
            Back to the test plan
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
            aria-label="Blank signature boxes"
          />
          Blank signature boxes (to sign by hand)
        </label>
        <Button onClick={() => window.print()}>
          <Printer />
          Print / Save as PDF
        </Button>
        <span className="text-sm text-muted-foreground">
          For a PDF, choose &ldquo;Save as PDF&rdquo; as the printer.
        </span>
      </div>

      <article
        className="bg-white p-4 text-[11px] text-black print:p-0"
        aria-label="Printed test plan"
      >
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-lg font-bold underline">
              Test plan for {project.name}
              {p.release ? ` ${p.release.name}` : ''}
            </h1>
            <div className="mt-1">
              Doc No. <span className="font-mono">{p.docNo}</span> · {p.title}
            </div>
          </div>
          <table className="border-collapse">
            <tbody>
              <tr>
                {box('Approve', 'approved', review?.approved ?? null)}
                {box('Check', 'checked', review?.checked ?? null)}
                {box('Make', 'made', review?.made ?? null)}
              </tr>
            </tbody>
          </table>
        </div>

        <table className="mt-3 w-full border-collapse">
          <thead>
            <tr>
              {HEADERS.map((h) => (
                <th key={h} className="border border-[#8c8c8c] bg-[#D9D9D9] px-1 py-1 font-bold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {topics.length === 0 && (
              <tr>
                <td colSpan={HEADERS.length} className="border p-2">
                  The test plan has no topics yet.
                </td>
              </tr>
            )}
            {topics.map((t) =>
              t.rows.map((r, i) => (
                <tr key={r.id} className="break-inside-avoid">
                  {i === 0 && (
                    <>
                      <td
                        rowSpan={t.rows.length}
                        className="border border-[#b8b8b8] px-1 text-center align-middle font-bold"
                      >
                        {t.no}
                      </td>
                      <td
                        rowSpan={t.rows.length}
                        className="border border-[#b8b8b8] px-1 text-center align-middle font-bold"
                      >
                        {t.name}
                      </td>
                    </>
                  )}
                  {cell(r, r.no, 'text-center')}
                  {cell(r, r.subTopic, 'font-bold')}
                  {cell(r, r.purpose)}
                  {cell(r, r.category)}
                  {cell(
                    r,
                    <>
                      {r.environment}
                      {pictures(r.pictures.environment)}
                    </>,
                  )}
                  {cell(
                    r,
                    <>
                      {(() => {
                        const table = shownDeviceTable(r);
                        return table ? (
                          <DeviceTableView
                            table={table}
                            variant="formal"
                            label={`Device under test of ${r.no} ${r.subTopic}`}
                          />
                        ) : (
                          r.shown.device
                        );
                      })()}
                      {pictures(r.pictures.device)}
                    </>,
                  )}
                  {cell(r, r.shown.pic)}
                  {cell(r, r.shown.result, 'font-bold')}
                  {cell(r, r.shown.docNo, 'font-mono')}
                  {cell(r, r.remark)}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </article>
    </div>
  );
}
