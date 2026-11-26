/**
 * Colours of the Device under test tables (design §6): hex helpers, readable text on a background,
 * contrast warning. Pure; the web, the Excel export and the settings checks all use these.
 */
export const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

/** Lowest contrast ratio (WCAG AA for normal text) a header text should have against its fill. */
export const MIN_CONTRAST = 4.5;

const DARK_TEXT = '#1F2933';
const LIGHT_TEXT = '#FFFFFF';

function channels(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: readonly number[]): string {
  return `#${rgb
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()}`;
}

/** Relative luminance (0 black … 1 white) of `#RRGGBB`. */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio (1 … 21) between two colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** True when `text` on `background` is harder to read than {@link MIN_CONTRAST}. */
export function lowContrast(background: string, text: string): boolean {
  return contrastRatio(background, text) < MIN_CONTRAST;
}

/** Dark or white text, whichever reads better on `background`. */
export function readableText(background: string): string {
  return contrastRatio(background, DARK_TEXT) >= contrastRatio(background, LIGHT_TEXT)
    ? DARK_TEXT
    : LIGHT_TEXT;
}

/** The colour mixed with black (`amount` < 0) or white (`amount` > 0), amount from -1 to 1. */
export function shade(hex: string, amount: number): string {
  const target = amount < 0 ? 0 : 255;
  const k = Math.min(1, Math.abs(amount));
  return toHex(channels(hex).map((c) => c + (target - c) * k));
}
