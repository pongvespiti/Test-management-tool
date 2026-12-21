import type { ReactNode } from 'react';

/** How the defect form is arranged: today's single column, or two columns when there is room. */
export type DefectFormLayout = 'single' | 'split';

/** Every part of the defect form, built by `DefectForm` and placed here. */
export interface DefectFormSlots {
  link: ReactNode;
  title: ReactNode;
  severity: ReactNode;
  priority: ReactNode;
  release: ReactNode;
  team: ReactNode;
  assignee: ReactNode;
  foundBuild: ReactNode;
  fixedBuild: ReactNode;
  description: ReactNode;
  steps: ReactNode;
  expected: ReactNode;
  actual: ReactNode;
  foundIn: ReactNode;
  fixedIn: ReactNode;
  environment: ReactNode;
  attachments: ReactNode;
  externalKey: ReactNode;
  /** Hint (left) and Cancel / Save buttons (right). */
  footer: ReactNode;
}

/** The form class for a layout: the two-column one is a container the width queries look at. */
export const formClass = (layout: DefectFormLayout) =>
  layout === 'split' ? '@container flex min-h-0 flex-1 flex-col' : 'flex flex-col gap-4';

/**
 * One column below the container width of 56rem; above it the main text on the left (about 62%) and
 * the classification fields on the right (about 38%). The body scrolls and the footer stays in view.
 * The document order is the visual order at every width (main text first, then the side fields),
 * so Tab follows what is on screen without any CSS reordering.
 */
function Split({ s }: { s: DefectFormSlots }) {
  const cell = (node: ReactNode) => (node ? <div>{node}</div> : null);
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4" data-slot="defect-body">
        <div className="grid gap-4 @4xl:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] @4xl:items-start @4xl:gap-x-6">
          <div className="flex flex-col gap-4" data-slot="defect-main">
            {cell(s.link)}
            {cell(s.title)}
            {cell(s.description)}
            {cell(s.steps)}
            <div className="grid items-start gap-4 @xl:grid-cols-2">
              {s.expected}
              {s.actual}
            </div>
            {cell(s.attachments)}
          </div>
          <div className="flex flex-col gap-4" data-slot="defect-side">
            <div className="grid grid-cols-2 gap-4">
              {s.severity}
              {s.priority}
            </div>
            {cell(s.team)}
            {cell(s.assignee)}
            {cell(s.release)}
            {cell(s.foundBuild)}
            {cell(s.fixedBuild)}
            {cell(s.foundIn)}
            {cell(s.fixedIn)}
            {cell(s.environment)}
            {cell(s.externalKey)}
          </div>
        </div>
      </div>
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-6 py-3"
        data-slot="defect-footer"
      >
        {s.footer}
      </div>
    </>
  );
}

/** Today's layout, used by the Defects page and the defect page. */
function Single({ s }: { s: DefectFormSlots }) {
  return (
    <>
      {s.link}
      {s.title}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {s.severity}
        {s.priority}
        {s.release}
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {s.team}
        {s.assignee}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {s.foundBuild}
        {s.fixedBuild}
      </div>
      {s.description}
      {s.steps}
      <div className="grid gap-4 sm:grid-cols-2">
        {s.expected}
        {s.actual}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {s.foundIn}
        {s.fixedIn}
      </div>
      {s.environment}
      {s.attachments}
      {s.externalKey}
      <div className="mt-1 flex items-center justify-end gap-2">{s.footer}</div>
    </>
  );
}

export function DefectFormBody({
  layout,
  slots,
}: {
  layout: DefectFormLayout;
  slots: DefectFormSlots;
}) {
  return layout === 'split' ? <Split s={slots} /> : <Single s={slots} />;
}
