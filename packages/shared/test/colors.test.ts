import { describe, expect, it } from '@jest/globals';
import {
  DEFAULT_DEVICE_TABLE_COLORS,
  COLOR_PRESETS,
  HEX_COLOR,
  contrastRatio,
  deviceTableSettingsSchema,
  lowContrast,
  readableText,
  resolveDeviceTableSettings,
  shade,
} from '../src';

describe('colour helpers', () => {
  it('measures contrast from 1 (same) to 21 (black on white)', () => {
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 3);
  });

  it('warns when the header text is hard to read', () => {
    expect(lowContrast('#F1F3F5', '#FFFFFF')).toBe(true);
    expect(lowContrast('#1B365D', '#FFFFFF')).toBe(false);
    expect(
      lowContrast(DEFAULT_DEVICE_TABLE_COLORS.headerBg, DEFAULT_DEVICE_TABLE_COLORS.headerText),
    ).toBe(false);
  });

  it('picks dark text on light fills and white text on dark ones', () => {
    expect(readableText('#F1F3F5')).toBe('#1F2933');
    expect(readableText('#1B365D')).toBe('#FFFFFF');
  });

  it('shades towards black or white', () => {
    expect(shade('#2B4A7C', 0)).toBe('#2B4A7C');
    expect(shade('#FFFFFF', -0.5)).toBe('#808080');
    expect(shade('#000000', 1)).toBe('#FFFFFF');
  });

  it('keeps every preset a valid colour', () => {
    expect(COLOR_PRESETS.every((c) => HEX_COLOR.test(c))).toBe(true);
  });
});

describe('device table colour settings', () => {
  const base = { defaultView: 'A', limits: { A: 5, B: 6, C: 5, D: 8, fRows: 8, fCols: 4 } };

  it('falls back to the default colours for settings saved before colours existed', () => {
    expect(resolveDeviceTableSettings(base).colors).toEqual(DEFAULT_DEVICE_TABLE_COLORS);
  });

  it('accepts hex colours and a null stripe, and refuses anything else', () => {
    const colors = { ...DEFAULT_DEVICE_TABLE_COLORS, stripe: '#F8F9FA' };
    expect(deviceTableSettingsSchema.safeParse({ ...base, colors }).success).toBe(true);
    expect(
      deviceTableSettingsSchema.safeParse({ ...base, colors: { ...colors, headerBg: 'red' } })
        .success,
    ).toBe(false);
  });
});
