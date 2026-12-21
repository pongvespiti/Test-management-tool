import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { DEFAULT_PRINT_SETUP } from '@tmt/shared';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { PrintSetupPanel } from './print-setup-panel';

const show = () =>
  renderWithProviders(
    <PrintSetupPanel setup={DEFAULT_PRINT_SETUP} onChange={jest.fn()} readOnly={false} />,
  );

describe('PrintSetupPanel', () => {
  afterEach(() => window.localStorage.clear());

  it('words every setting in English', () => {
    show();
    expect(screen.getByText('Orientation')).toBeInTheDocument();
    expect(screen.getByText('Repeat the table header on every page')).toBeInTheDocument();
    expect(screen.getByText('Fit to page width')).toBeInTheDocument();
  });

  describe('in Thai', () => {
    beforeEach(() => window.localStorage.setItem('tmt.locale', 'th'));

    it('words the labels, the choices and the switches in Thai', async () => {
      show();
      expect(await screen.findByText('แนวกระดาษ')).toBeInTheDocument();
      for (const text of [
        'กระดาษ',
        'ขอบกระดาษ',
        'ขนาด',
        'ชื่อเรื่องและเลขที่เอกสาร',
        'ช่องลายเซ็น',
        'แถวที่ยาวเกินหนึ่งหน้า',
        'พิมพ์หัวตารางซ้ำทุกหน้า',
        'เลขหน้า (หน้า x / y)',
        'ขึ้นหน้าใหม่ทุกหัวข้อ',
      ])
        expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'แนวกระดาษ' })).toHaveTextContent('แนวนอน');
      expect(screen.getByRole('combobox', { name: 'ขนาด' })).toHaveTextContent('พอดีความกว้างหน้า');
      expect(screen.getByRole('switch', { name: 'ขึ้นหน้าใหม่ทุกหัวข้อ' })).toBeInTheDocument();
    });

    it('words the only-testers note in Thai when the setup is read only', async () => {
      renderWithProviders(
        <PrintSetupPanel setup={DEFAULT_PRINT_SETUP} onChange={jest.fn()} readOnly />,
      );
      expect(await screen.findByText(/เฉพาะ Tester และหัวหน้าทีมที่บันทึก/)).toBeInTheDocument();
    });
  });
});
