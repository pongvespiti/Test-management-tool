import type { AttachmentDTO } from '@tmt/shared';

/** Where a file offered to a new defect comes from. */
export type CopyFileKind = 'reference' | 'step' | 'other';

/** One file the "New defect" dialog offers to copy into the defect. */
export interface CopyFileOption {
  attachment: AttachmentDTO;
  kind: CopyFileKind;
  /** The picture shown as the expected / actual screen on the defect page. */
  screen: 'expected' | 'actual' | null;
  /** Ticked when the dialog opens (the case pictures and the files of the failing step). */
  defaultOn: boolean;
}

const isImage = (a: AttachmentDTO) => a.mimeType.startsWith('image/');

/**
 * The files of a defect started from the NG step `stepIndex`: the reference pictures of the test
 * case, then the files of that step, then the other files of the run case (unticked at first). The
 * API gives the same roles: a case picture is the expected screen, the first picture of the step
 * the actual screen.
 */
export function copyFileOptions(
  referencePictures: readonly AttachmentDTO[],
  runCaseFiles: readonly AttachmentDTO[],
  stepIndex: number,
): CopyFileOption[] {
  const stepFiles = runCaseFiles.filter((a) => a.stepIndex === stepIndex);
  const firstPicture = stepFiles.find(isImage);
  const others = runCaseFiles.filter((a) => a.stepIndex !== stepIndex);
  return [
    ...referencePictures.filter(isImage).map((attachment) => ({
      attachment,
      kind: 'reference' as const,
      screen: 'expected' as const,
      defaultOn: true,
    })),
    ...stepFiles.map((attachment) => ({
      attachment,
      kind: 'step' as const,
      screen: attachment === firstPicture ? ('actual' as const) : null,
      defaultOn: true,
    })),
    ...others.map((attachment) => ({
      attachment,
      kind: 'other' as const,
      screen: null,
      defaultOn: false,
    })),
  ];
}

/**
 * Ids to copy: the files ticked at the start minus those the tester unticked, plus those ticked
 * by hand; never more than `max` (the first ones win).
 */
export function selectedCopyIds(
  options: readonly CopyFileOption[],
  unticked: ReadonlySet<string>,
  ticked: ReadonlySet<string>,
  max: number,
): string[] {
  return options
    .filter((o) => (o.defaultOn ? !unticked.has(o.attachment.id) : ticked.has(o.attachment.id)))
    .map((o) => o.attachment.id)
    .slice(0, max);
}

/**
 * The picture saved as the actual screen: the API gives it to the first ticked picture of the
 * failing step, so unticking the first one moves the label to the next one.
 */
export function actualScreenId(
  options: readonly CopyFileOption[],
  ids: readonly string[],
): string | null {
  const ticked = new Set(ids);
  const hit = options.find(
    (o) => o.kind === 'step' && isImage(o.attachment) && ticked.has(o.attachment.id),
  );
  return hit?.attachment.id ?? null;
}
