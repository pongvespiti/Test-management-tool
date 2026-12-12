import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { QrCode } from './qr-code';

const pathOf = () => screen.getByRole('img').querySelector('path')!.getAttribute('d');

describe('QrCode', () => {
  it('draws a labelled SVG with dark modules', () => {
    render(<QrCode value="https://tmt.example.com/stands" label="QR code of the lab" />);
    expect(screen.getByRole('img', { name: 'QR code of the lab' })).toBeInTheDocument();
    expect(pathOf()).toMatch(/^M\d+ \d+h1v1h-1z/);
  });

  it('draws the same code for the same address and another for another address', () => {
    const { unmount } = render(<QrCode value="https://tmt.example.com/a" label="a" />);
    const first = pathOf();
    unmount();
    const again = render(<QrCode value="https://tmt.example.com/a" label="a" />);
    expect(pathOf()).toBe(first);
    again.unmount();
    render(<QrCode value="https://tmt.example.com/b" label="b" />);
    expect(pathOf()).not.toBe(first);
  });
});
