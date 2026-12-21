/** Text put in front of and after the failing step in "Steps to reproduce". It stays in the stored text. */
const FAILED_ARROW = '→';
const FAILED_TAG = '[FAILED]';

/** One line of a steps text; `failed` is set for the line carrying the failing-step marker. */
export interface StepTextLine {
  /** The line without the marker. */
  text: string;
  failed: boolean;
}

/** The line as stored for the failing step: `→ 2. Look at the room card  [FAILED]`. */
export function markFailedLine(line: string): string {
  return `${FAILED_ARROW} ${line}  ${FAILED_TAG}`;
}

const MARKED = /^\s*(?:→\s*)?(.*?)\s*\[FAILED\]\s*$/;

/** Splits a steps text into lines, taking the failing-step marker off the marked ones. */
export function parseStepText(text: string): StepTextLine[] {
  return text.split('\n').map((raw) => {
    const m = MARKED.exec(raw);
    return m ? { text: m[1] ?? '', failed: true } : { text: raw, failed: false };
  });
}

/** True when the text names a failing step. */
export function hasFailingStep(text: string): boolean {
  return parseStepText(text).some((l) => l.failed);
}
