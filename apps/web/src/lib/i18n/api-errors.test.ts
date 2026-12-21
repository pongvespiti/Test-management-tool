import { describe, expect, it } from '@jest/globals';
import { translateApiMessage } from './api-errors';

describe('translateApiMessage', () => {
  it('leaves English as it came', () => {
    expect(translateApiMessage('en', 'Test case not found')).toBe('Test case not found');
  });

  it('words a fixed message in Thai', () => {
    expect(translateApiMessage('th', 'The current password is not correct')).toBe(
      'รหัสผ่านปัจจุบันไม่ถูกต้อง',
    );
  });

  it('words the missing NG step note message in Thai with the step numbers', () => {
    expect(translateApiMessage('th', 'Step 2 is NG: write what was different before saving')).toBe(
      'ขั้นตอนที่ 2 เป็น NG: เขียนสิ่งที่ต่างไปก่อนบันทึก',
    );
    expect(
      translateApiMessage('th', 'Steps 2, 5 are NG: write what was different before saving'),
    ).toBe('ขั้นตอนที่ 2, 5 เป็น NG: เขียนสิ่งที่ต่างไปก่อนบันทึก');
  });

  it('words a "not found" and a taken name in Thai, and keeps the name', () => {
    expect(translateApiMessage('th', 'Test plan not found')).toBe('ไม่พบแผนทดสอบ');
    expect(translateApiMessage('th', 'Username somchai is already used')).toBe(
      'ชื่อผู้ใช้ somchai ถูกใช้แล้ว',
    );
  });

  it('keeps a message it does not know', () => {
    expect(translateApiMessage('th', 'Something odd happened')).toBe('Something odd happened');
  });
});
