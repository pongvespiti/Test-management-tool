import { Check, Minus, X, type LucideIcon } from 'lucide-react';
import type { ResultStatus } from '@tmt/shared';

/** Look of a judged step: icon and theme-token classes (no colour codes). */
export interface StepTone {
  icon: LucideIcon;
  /** Text and icon colour. */
  text: string;
  /** Soft background of the row and the result pill. */
  tint: string;
  /** Strong background (number-cell disc, progress segment). */
  solid: string;
  /** Edge colour of the row. */
  edge: string;
}

export const STEP_TONES: Partial<Record<ResultStatus, StepTone>> = {
  ok: {
    icon: Check,
    text: 'text-success',
    tint: 'bg-success/10',
    solid: 'bg-success',
    edge: 'border-l-success',
  },
  ng: {
    icon: X,
    text: 'text-destructive',
    tint: 'bg-destructive/10',
    solid: 'bg-destructive',
    edge: 'border-l-destructive',
  },
  blocked: {
    icon: Minus,
    text: 'text-warning',
    tint: 'bg-warning/10',
    solid: 'bg-warning',
    edge: 'border-l-warning',
  },
};
